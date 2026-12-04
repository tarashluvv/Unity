'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import PINModal from '@/components/PINModal';
import { authenticateWithBiometric, getBiometricType, getTelegramWebApp } from '@/lib/telegram-auth';
import { Fingerprint, ScanFace, ShieldCheck, ShieldX, KeyRound, Loader2 } from 'lucide-react';
import QRCode from 'react-qr-code';

type BiometricState = 'idle' | 'checking' | 'success' | 'failed' | 'unavailable' | 'access_denied';

export default function AuthPage() {
  const { navigate } = useNavigation();
  const { isAuthenticated, hasPIN, setupPIN, verifyPIN, refreshUser } = useAuth() as any;
  const [showPINSetup, setShowPINSetup] = useState(false);
  const [showPINVerify, setShowPINVerify] = useState(false);
  const [biometricState, setBiometricState] = useState<BiometricState>('idle');
  const [biometricType, setBiometricType] = useState<'finger' | 'face' | 'unknown' | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Fallback login
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [userId, setUserId] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [fallbackStatus, setFallbackStatus] = useState<string>('');
  const [fallbackLoading, setFallbackLoading] = useState(false);

  const timeoutRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cleanupTimeouts = () => { timeoutRef.current.forEach(clearTimeout); timeoutRef.current = []; };
  useEffect(() => () => { cleanupTimeouts(); if (pollRef.current) clearInterval(pollRef.current); }, []);

  useEffect(() => {
    if (isAuthenticated) {
      const safetyTimer = setTimeout(() => { setCheckingAuth(false); setShowPINVerify(true); }, 8000);
      checkAuthFlow().finally(() => { clearTimeout(safetyTimer); setCheckingAuth(false); });
    } else {
      setCheckingAuth(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  useEffect(() => {
    if (!fallbackOpen || users.length) return;
    fetch('/api/auth/password-login/users').then((r) => r.json()).then((d) => setUsers(d.users || [])).catch(() => null);
  }, [fallbackOpen, users.length]);

  const checkAuthFlow = async () => {
    if (!hasPIN) { setShowPINSetup(true); return; }
    setBiometricType(getBiometricType());
    setBiometricState('checking');
    const result = await authenticateWithBiometric('Подтвердите вход в приложение');
    if (result.success) {
      setBiometricState('success');
      sessionStorage.setItem('session_verified', 'true');
      timeoutRef.current.push(setTimeout(() => navigate({ page: 'home' }), 600));
    } else {
      if (result.reason === 'unavailable' || result.reason === 'no_manager') setBiometricState('unavailable');
      else if (result.reason === 'access_denied') setBiometricState('access_denied');
      else setBiometricState('failed');
      timeoutRef.current.push(setTimeout(() => setShowPINVerify(true), 500));
    }
  };

  const handlePINSetup = async (pin: string) => {
    const success = await setupPIN(pin);
    if (success) { sessionStorage.setItem('session_verified', 'true'); navigate({ page: 'home' }); }
    return success;
  };
  const handlePINVerify = async (pin: string) => {
    const success = await verifyPIN(pin);
    if (success) { sessionStorage.setItem('session_verified', 'true'); navigate({ page: 'home' }); }
    return success;
  };

  const submitFallback = async () => {
    if (!userId) return;
    setFallbackLoading(true);
    setFallbackStatus('');
    try {
      const res = await fetch('/api/auth/password-login/request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: Number(userId), client_type: 'desktop' }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Ошибка');
      setRequestId(d.request.id);
      setFallbackStatus('pending');
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        const sr = await fetch(`/api/auth/password-login/status/${d.request.id}`);
        const sd = await sr.json();
        if (sd.status === 'approved' && sd.token) {
          if (pollRef.current) clearInterval(pollRef.current);
          localStorage.setItem('telegram_token', sd.token);
          localStorage.setItem('telegram_user', JSON.stringify(sd.user));
          sessionStorage.setItem('session_verified', 'true');
          setFallbackStatus('approved');
          if (typeof refreshUser === 'function') await refreshUser();
          window.location.reload();
        } else if (sd.status === 'rejected' || sd.status === 'expired') {
          if (pollRef.current) clearInterval(pollRef.current);
          setFallbackStatus(sd.status);
        }
      }, 3000);
    } catch (e: any) {
      setFallbackStatus(e.message || 'Ошибка');
    } finally {
      setFallbackLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#1c1c1e] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-3xl p-6">
          <div className="w-16 h-16 bg-blue-600/20 border border-blue-500/30 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldCheck size={32} className="text-blue-400" />
          </div>
          <h1 className="text-2xl font-semibold text-[#d7d7d7] mb-2 text-center">Вход</h1>
          <p className="text-sm text-gray-400 text-center mb-4">Откройте через Telegram Mini App или используйте резервный вход.</p>

          {!fallbackOpen ? (
            <button onClick={() => setFallbackOpen(true)} className="w-full py-3 rounded-2xl bg-white/10 text-[#d7d7d7] flex items-center justify-center gap-2">
              <KeyRound size={16} /> Резервный вход
            </button>
          ) : (
            <div className="space-y-3">
              <select value={userId} onChange={(e) => setUserId(e.target.value)} className="w-full bg-white/8 border border-gray-700/50 rounded-2xl px-4 py-3 text-[#d7d7d7]">
                <option value="">Выберите пользователя</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name} {u.family_name || ''} — {u.role}{u.city_name ? `, ${u.city_name}` : ''}</option>)}
              </select>
              <button onClick={submitFallback} disabled={fallbackLoading || !userId || fallbackStatus === 'pending'} className="w-full py-3 rounded-2xl bg-blue-600 text-white disabled:opacity-50 flex items-center justify-center gap-2">
                {fallbackLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                {fallbackStatus === 'pending' ? 'Ожидание подтверждения админа...' : 'Запросить вход'}
              </button>
              {fallbackStatus && fallbackStatus !== 'pending' && (
                <div className={`text-sm text-center ${fallbackStatus === 'approved' ? 'text-green-400' : 'text-red-400'}`}>
                  {fallbackStatus === 'approved' ? 'Одобрено, вход...' : fallbackStatus === 'rejected' ? 'Запрос отклонён администратором' : fallbackStatus === 'expired' ? 'Запрос истёк' : fallbackStatus}
                </div>
              )}
              {fallbackStatus === 'pending' && requestId && (
                <div className="space-y-3 text-center">
                  <div className="bg-white p-3 rounded-2xl inline-block mx-auto">
                    <QRCode value={`login-request:${requestId}`} size={160} />
                  </div>
                  <div className="text-xs text-gray-400">Администратор может отсканировать QR в приложении или ответить «Unity» в Telegram. Страница обновится после одобрения.</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return <div className="min-h-screen bg-[#1c1c1e] flex items-center justify-center"><div className="w-10 h-10 border-4 border-gray-600 border-t-blue-400 rounded-full animate-spin" /></div>;
  }

  const BiometricIcon = biometricType === 'face' ? ScanFace : Fingerprint;
  const biometricLabel: Record<BiometricState, string> = { idle: '', checking: 'Проверка личности...', success: 'Вход подтверждён', failed: 'Не удалось подтвердить', unavailable: 'Биометрия недоступна', access_denied: 'Доступ к биометрии запрещён' };
  const iconColor: Record<BiometricState, string> = { idle: 'text-gray-500', checking: 'text-blue-400', success: 'text-green-400', failed: 'text-red-400', unavailable: 'text-gray-500', access_denied: 'text-orange-400' };

  return (
    <div className="min-h-screen bg-[#1c1c1e] flex flex-col items-center justify-center p-6">
      <div className="w-24 h-24 rounded-full border-2 border-white/10 flex items-center justify-center mb-6 bg-white/5">
        {biometricState === 'success' ? <ShieldCheck size={44} className="text-green-400" /> : biometricState === 'access_denied' ? <ShieldX size={44} className="text-orange-400" /> : <BiometricIcon size={44} className={iconColor[biometricState]} />}
      </div>
      <h2 className="text-lg font-semibold text-[#d7d7d7] mb-2 text-center">{biometricLabel[biometricState]}</h2>
      {(biometricState === 'failed' || biometricState === 'access_denied' || biometricState === 'unavailable') && (
        <button onClick={() => setShowPINVerify(true)} className="mt-4 px-6 py-3 rounded-2xl bg-white/10 text-[#d7d7d7]">Войти по PIN</button>
      )}
      <PINModal isOpen={showPINSetup} onClose={() => {}} onSubmit={handlePINSetup} title="Установите PIN" description="Установите 4-значный PIN для защиты входа" mode="setup" />
      <PINModal isOpen={showPINVerify} onClose={() => setShowPINVerify(false)} onSubmit={handlePINVerify} title="Введите PIN" description="Подтвердите вход PIN-кодом" mode="verify" />
    </div>
  );
}
