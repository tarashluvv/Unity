'use client';

import { useState, useEffect, useRef } from 'react';
import { authenticateWithBiometric, getTelegramWebApp } from '@/lib/telegram-auth';

interface UseBiometricLockOptions {
  autoLockTimeout?: number; // milliseconds, default 5 min
  enabled?: boolean;
  authReason?: string;
}

export function useBiometricLock(options: UseBiometricLockOptions = {}) {
  const {
    autoLockTimeout = 5 * 60 * 1000,
    enabled = true,
    authReason = 'Подтвердите личность для продолжения',
  } = options;

  const [isLocked, setIsLocked] = useState(false);
  const lastActivityRef = useRef<number>(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    lastActivityRef.current = Date.now();

    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setIsLocked(true), autoLockTimeout);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        lastActivityRef.current = Date.now();
      } else {
        const elapsed = Date.now() - lastActivityRef.current;
        if (elapsed > autoLockTimeout) setIsLocked(true);
      }
    };

    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    window.addEventListener('scroll', handleActivity);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    handleActivity(); // start initial timer

    return () => {
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [autoLockTimeout, enabled]);

  // Attempt to authenticate using Telegram BiometricManager when the lock appears
  const unlock = async (): Promise<boolean> => {
    const webApp = getTelegramWebApp();

    if (webApp?.BiometricManager?.isBiometricAvailable) {
      // Use Telegram native biometric
      const result = await authenticateWithBiometric(authReason);
      if (result.success) {
        setIsLocked(false);
        return true;
      }
      return false;
    }

    // Outside Telegram or biometric unavailable — caller is responsible for PIN check
    setIsLocked(false);
    return true;
  };

  const lock = () => setIsLocked(true);

  return { isLocked, unlock, lock };
}
