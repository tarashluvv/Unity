'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import {
  getTelegramWebApp,
  hapticFeedback,
  deviceStorageSet,
  secureStorageSet,
} from '@/lib/telegram-auth';
import type { Role, Permissions, PermissionKey } from '@/types/auth';

interface User {
  id: number;
  telegram_id: number;
  name: string;
  family_name: string;
  birth_date?: string;
  role: Role;
  permissions: Permissions;
  assigned_region_id: number | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasPIN: boolean;
  login: (
    telegramId: number,
    name: string,
    familyName: string,
    skipLoading?: boolean
  ) => Promise<void>;
  logout: () => void;
  setupPIN: (pin: string) => Promise<boolean>;
  verifyPIN: (pin: string) => Promise<boolean>;
  setHasPIN: (value: boolean) => void;
  updateUser: (user: User) => void;
  handleUnauthorized: () => Promise<void>;
  hasPermission: (permission: PermissionKey) => boolean;
  isAdmin: () => boolean;
  isRegionalManager: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Storage helpers ─────────────────────────────────────────────────────────
//
// BOOT RULE: localStorage is always read synchronously at startup — it's the
// source of truth and is guaranteed to resolve instantly. Telegram storage APIs
// (DeviceStorage / SecureStorage) are callback-based and may never fire their
// callbacks if the SDK isn't ready. We only write to them as a fire-and-forget
// background sync after the app is already displayed.

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function lsRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

// Write to Telegram storages in the background — never awaited at boot
function bgSync(key: string, value: string | null): void {
  if (value === null) {
    deviceStorageSet(key, '').catch(() => {});
    secureStorageSet(key, '').catch(() => {});
  } else {
    deviceStorageSet(key, value).catch(() => {});
    // Only mirror token to SecureStorage (biometric-protected on device)
    if (key === 'telegram_token') {
      secureStorageSet(key, value).catch(() => {});
    }
  }
}

function saveSession(token: string, user: User, hasPIN: boolean): void {
  lsSet('telegram_token', token);
  lsSet('telegram_user', JSON.stringify(user));
  lsSet('has_pin', String(hasPIN));
  // Mirror to Telegram storage in the background
  bgSync('telegram_token', token);
  bgSync('telegram_user', JSON.stringify(user));
  bgSync('has_pin', String(hasPIN));
}

function clearSession(): void {
  lsRemove('telegram_token');
  lsRemove('telegram_user');
  lsRemove('has_pin');
  try {
    sessionStorage.removeItem('session_verified');
  } catch {}
  // Clear Telegram storage in background
  bgSync('telegram_token', null);
  bgSync('telegram_user', null);
  bgSync('has_pin', null);
}

// ─── AuthProvider ─────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPIN, setHasPIN] = useState(false);
  const { navigate } = useNavigation();

  const hasPermission = useCallback(
    (permission: PermissionKey): boolean => {
      if (!user) return false;
      return user.permissions[permission] === true;
    },
    [user]
  );

  const isAdmin = useCallback((): boolean => user?.role === 'admin', [user]);
  const isRegionalManager = useCallback((): boolean => user?.role === 'regional_manager', [user]);

  const login = useCallback(
    async (telegramId: number, name: string, familyName: string, skipLoading = false) => {
      try {
        if (!skipLoading) setIsLoading(true);

        const webApp = getTelegramWebApp();
        const initData = webApp?.initData || '';

        const response = await fetch('/api/auth/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            telegram_id: telegramId,
            name,
            family_name: familyName,
            init_data: initData,
          }),
        });

        if (!response.ok) throw new Error(`Auth failed: ${response.status}`);
        const data = await response.json();

        if (data.success) {
          setToken(data.token);
          setUser(data.user);
          setHasPIN(data.hasPIN);
          saveSession(data.token, data.user, data.hasPIN);
          hapticFeedback('success');
        }
      } catch (error) {
        console.error('Login error:', error);
        hapticFeedback('error');
      } finally {
        if (!skipLoading) setIsLoading(false);
      }
    },
    []
  );

  const handleUnauthorized = useCallback(async () => {
    clearSession();
    setToken(null);
    setUser(null);
    setHasPIN(false);

    const webApp = getTelegramWebApp();
    if (webApp?.initDataUnsafe?.user) {
      const tgUser = webApp.initDataUnsafe.user;
      await login(tgUser.id, tgUser.first_name, tgUser.last_name || '', true);
    } else {
      navigate({ page: 'auth' });
    }
  }, [login, navigate]);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      // ── Step 1: Read localStorage SYNCHRONOUSLY — guaranteed instant ──────
      const storedToken = lsGet('telegram_token');
      const storedUser = lsGet('telegram_user');
      const storedHasPIN = lsGet('has_pin');

      if (storedToken && storedUser) {
        // ── Step 2a: Validate the stored token against the server ────────────
        try {
          const res = await fetch('/api/profile', {
            headers: { Authorization: `Bearer ${storedToken}` },
          });

          if (res.ok) {
            if (!cancelled) {
              // Use FRESH data from the DB, not the stale localStorage copy.
              // This ensures role changes (e.g. user → admin) take effect immediately.
              const profileData = await res.json();
              const freshUser = profileData.user;
              const freshPermissions =
                typeof freshUser.permissions === 'string'
                  ? JSON.parse(freshUser.permissions)
                  : freshUser.permissions;

              const userToStore: User = {
                ...freshUser,
                role: freshUser.role || 'user',
                permissions: freshPermissions || {
                  can_upload: true,
                  can_edit: true,
                  can_delete: false,
                },
                assigned_region_id: freshUser.assigned_region_id || null,
              };

              setToken(storedToken);
              setUser(userToStore);
              setHasPIN(storedHasPIN === 'true');
              // Update localStorage with the fresh data
              lsSet('telegram_user', JSON.stringify(userToStore));
              setIsLoading(false);
            }
          } else {
            // Token expired / invalid — clear and try Telegram re-auth
            clearSession();
            const webApp = getTelegramWebApp();
            if (webApp?.initDataUnsafe?.user) {
              const tgUser = webApp.initDataUnsafe.user;
              await login(tgUser.id, tgUser.first_name, tgUser.last_name || '', true);
            }
            if (!cancelled) setIsLoading(false);
          }
        } catch {
          // Network error — trust the stored token optimistically
          if (!cancelled) {
            setToken(storedToken);
            const parsedUser = JSON.parse(storedUser);
            setUser({
              ...parsedUser,
              role: parsedUser.role || 'user',
              permissions: parsedUser.permissions || {
                can_upload: true,
                can_edit: true,
                can_delete: false,
              },
              assigned_region_id: parsedUser.assigned_region_id || null,
            });
            setHasPIN(storedHasPIN === 'true');
            setIsLoading(false);
          }
        }
      } else {
        // ── Step 2b: No stored session — try Telegram auto-login ────────────
        const webApp = getTelegramWebApp();
        if (webApp?.initDataUnsafe?.user) {
          const tgUser = webApp.initDataUnsafe.user;
          await login(tgUser.id, tgUser.first_name, tgUser.last_name || '', true);
        }
        if (!cancelled) setIsLoading(false);
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, [login]);

  const logout = () => {
    setUser(null);
    setToken(null);
    setHasPIN(false);
    clearSession();
    navigate({ page: 'auth' });
  };

  const setupPIN = async (pin: string): Promise<boolean> => {
    if (!token) return false;
    try {
      const response = await fetch('/api/auth/pin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pin }),
      });
      const data = await response.json();
      if (data.success) {
        setHasPIN(true);
        lsSet('has_pin', 'true');
        bgSync('has_pin', 'true');
        hapticFeedback('success');
        return true;
      }
      return false;
    } catch (error) {
      console.error('PIN setup error:', error);
      hapticFeedback('error');
      return false;
    }
  };

  const verifyPIN = async (pin: string): Promise<boolean> => {
    if (!token) return false;
    try {
      const response = await fetch('/api/auth/pin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pin }),
      });
      const data = await response.json();
      if (data.success) {
        hapticFeedback('success');
        return true;
      }
      hapticFeedback('error');
      return false;
    } catch (error) {
      console.error('PIN verification error:', error);
      hapticFeedback('error');
      return false;
    }
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
    lsSet('telegram_user', JSON.stringify(updatedUser));
    bgSync('telegram_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        hasPIN,
        login,
        logout,
        setupPIN,
        verifyPIN,
        setHasPIN,
        updateUser,
        handleUnauthorized,
        hasPermission,
        isAdmin,
        isRegionalManager,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
