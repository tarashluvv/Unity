'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Fingerprint, Lock, ScanFace, AlertCircle } from 'lucide-react';
import { authenticateWithBiometric, getTelegramWebApp, hapticFeedback } from '@/lib/telegram-auth';

interface BiometricLockProps {
  isLocked: boolean;
  onUnlock: () => void;
  reason?: string;
}

export default function BiometricLock({
  isLocked,
  onUnlock,
  reason = 'Требуется аутентификация',
}: BiometricLockProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [biometricType, setBiometricType] = useState<'finger' | 'face' | 'unknown' | null>(null);
  const [inTelegram, setInTelegram] = useState(false);
  // FIX: track whether BiometricManager.init() completed (or timed out)
  const [bmInited, setBmInited] = useState(false);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const webApp = getTelegramWebApp();
    if (!webApp?.BiometricManager) {
      setInTelegram(false);
      setBmInited(true); // no manager = init "done"
      return;
    }

    setInTelegram(true);
    const bm = webApp.BiometricManager;

    const checkReady = () => {
      setBiometricReady(bm.isBiometricAvailable);
      setBiometricType(bm.biometricType);
      setBmInited(true);
    };

    if (bm.isInited) {
      checkReady();
    } else {
      // FIX: add 3-second timeout — init callback sometimes never fires on older clients
      const fallback = setTimeout(() => {
        console.warn('BiometricManager.init() timed out — assuming unavailable');
        setBiometricReady(false);
        setBmInited(true);
      }, 3000);

      bm.init(() => {
        clearTimeout(fallback);
        checkReady();
      });
    }
  }, []);

  // FIX: keep a ref to the latest handleAuth so the auto-trigger effect never
  // captures a stale closure (previously had eslint-disable for missing dep)
  const handleAuthRef = useRef<(() => Promise<void>) | undefined>(undefined);

  const handleAuth = useCallback(async () => {
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      if (inTelegram) {
        // Use Telegram's native BiometricManager
        const result = await authenticateWithBiometric(reason);

        if (result.success) {
          hapticFeedback('success');
          onUnlock();
        } else {
          hapticFeedback('error');
          switch (result.reason) {
            case 'unavailable':
              setError('Биометрия недоступна на этом устройстве');
              break;
            case 'access_denied':
              setError('Доступ к биометрии запрещён. Разрешите в настройках Telegram.');
              break;
            case 'failed':
              setError('Не удалось пройти аутентификацию. Попробуйте ещё раз.');
              break;
            case 'no_manager':
              setError('Биометрический менеджер недоступен');
              break;
            default:
              setError('Ошибка аутентификации');
          }
        }
      } else {
        // Outside Telegram — simply unlock (PIN will handle security)
        onUnlock();
      }
    } catch (err) {
      hapticFeedback('error');
      console.error('Biometric auth error:', err);
      setError('Произошла ошибка при аутентификации');
    } finally {
      setLoading(false);
    }
  }, [loading, inTelegram, reason, onUnlock]);

  // Keep ref in sync with latest version
  handleAuthRef.current = handleAuth;

  // Auto-trigger once when all conditions are met — use ref to avoid stale closure
  useEffect(() => {
    if (isLocked && bmInited && inTelegram && biometricReady && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      handleAuthRef.current?.();
    }
    if (!isLocked) {
      autoTriggeredRef.current = false;
    }
  }, [isLocked, bmInited, inTelegram, biometricReady]);

  const openSettings = () => {
    const webApp = getTelegramWebApp();
    webApp?.BiometricManager?.openSettings();
  };

  if (!isLocked) return null;

  const iconForType = () => {
    if (!inTelegram || !biometricReady) return <Lock size={40} className="text-blue-400" />;
    if (biometricType === 'face') return <ScanFace size={40} className="text-blue-400" />;
    return <Fingerprint size={40} className="text-blue-400" />;
  };

  const labelForType = () => {
    if (!inTelegram) return 'Разблокировать';
    if (!biometricReady) return 'Биометрия недоступна';
    if (biometricType === 'face') return 'Face ID';
    if (biometricType === 'finger') return 'Touch ID';
    return 'Биометрия';
  };

  return (
    <div className="fixed inset-0 bg-[#1c1c1e] z-50 flex flex-col items-center justify-center p-6">
      <div className="text-center max-w-sm w-full">
        {/* Icon */}
        <div
          className={`w-24 h-24 mx-auto mb-8 rounded-full flex items-center justify-center transition-all ${
            loading
              ? 'bg-blue-600/30 border-2 border-blue-400/60 animate-pulse'
              : 'bg-blue-600/20 border-2 border-blue-500/30'
          }`}
        >
          {iconForType()}
        </div>

        <h2 className="text-2xl font-semibold text-[#d7d7d7] mb-2">Приложение заблокировано</h2>
        <p className="text-gray-400 text-sm mb-8 leading-relaxed">{reason}</p>

        {/* Primary action */}
        <button
          onClick={handleAuth}
          disabled={loading}
          className="w-full py-4 bg-blue-600 text-white rounded-2xl font-semibold text-base flex items-center justify-center gap-3 active:opacity-80 disabled:opacity-60 transition-opacity"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Проверка...
            </>
          ) : (
            <>
              {iconForType()}
              {labelForType()}
            </>
          )}
        </button>

        {/* Error state */}
        {error && (
          <div className="mt-4 flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            <AlertCircle size={16} className="text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-400 text-sm text-left">{error}</p>
          </div>
        )}

        {/* Open Settings shortcut (shown when access denied) */}
        {error?.includes('настройках') && inTelegram && (
          <button
            onClick={openSettings}
            className="mt-3 w-full py-3 bg-white/5 border border-gray-600/40 rounded-xl text-gray-300 text-sm"
          >
            Открыть настройки биометрии
          </button>
        )}

        <p className="text-xs text-gray-600 mt-6">
          {inTelegram && biometricReady
            ? `Используется ${labelForType()} из Telegram`
            : 'Введите PIN для продолжения'}
        </p>
      </div>
    </div>
  );
}
