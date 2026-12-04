'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import PINModal from '@/components/PINModal';
import {
  User,
  Calendar,
  LogOut,
  Lock,
  Camera,
  UserCog,
  Edit2,
  Check,
  X,
  Moon,
  Sun,
  Shield,
  Fingerprint,
  HomeIcon,
  Smartphone,
  Info,
} from 'lucide-react';
import {
  authenticateWithBiometric,
  getBiometricType,
  hapticFeedback,
  hapticSelection,
  cloudStorageSet,
  cloudStorageGet,
  addToHomeScreen,
  checkHomeScreenStatus,
  getUserData,
  getPlatform,
  getVersion,
  requestWriteAccess,
  secureStorageSet,
} from '@/lib/telegram-auth';

export default function ProfilePage() {
  const { user, token, logout, setupPIN, updateUser, isAdmin } = useAuth();
  const { navigate } = useNavigation();
  const [showPINChange, setShowPINChange] = useState(false);
  const [formattedBirthDate, setFormattedBirthDate] = useState('');
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [editingFamilyName, setEditingFamilyName] = useState(false);
  const [editingBirthDate, setEditingBirthDate] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [familyNameValue, setFamilyNameValue] = useState('');
  const [birthDateValue, setBirthDateValue] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  // Telegram-specific state
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [homeScreenStatus, setHomeScreenStatus] = useState<
    'unsupported' | 'unknown' | 'added' | 'missed'
  >('unknown');
  const [tgPlatform, setTgPlatform] = useState('');
  const [tgVersion, setTgVersion] = useState('');
  const [writeAccessGranted, setWriteAccessGranted] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedTheme = (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');

    // Load Telegram platform info
    setTgPlatform(getPlatform());
    setTgVersion(getVersion());

    // Check home screen status
    checkHomeScreenStatus().then(setHomeScreenStatus);

    // Load biometric preference from CloudStorage
    cloudStorageGet('biometric_enabled').then((val) => {
      setBiometricEnabled(val === 'true');
    });

    // Check biometric availability
    const webApp = (window as any).Telegram?.WebApp;
    if (webApp?.BiometricManager) {
      const bm = webApp.BiometricManager;
      const checkBiometric = () => {
        setBiometricAvailable(bm.isBiometricAvailable);
      };
      if (bm.isInited) {
        checkBiometric();
      } else {
        bm.init(checkBiometric);
      }
    }
  }, []);

  const toggleTheme = async () => {
    hapticSelection();
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', newTheme);
      document.documentElement.classList.toggle('dark', newTheme === 'dark');
      // Sync to Telegram CloudStorage
      await cloudStorageSet('app_theme', newTheme);
    }
  };

  const handleToggleBiometric = async () => {
    hapticSelection();
    if (biometricEnabled) {
      // Disable biometric
      await cloudStorageSet('biometric_enabled', 'false');
      setBiometricEnabled(false);
      hapticFeedback('success');
      return;
    }
    // Enable biometric — authenticate first to confirm
    const result = await authenticateWithBiometric('Включить биометрический вход');
    if (result.success) {
      // Save biometric token to SecureStorage if provided
      if (result.token) {
        await secureStorageSet('biometric_token', result.token);
      }
      await cloudStorageSet('biometric_enabled', 'true');
      setBiometricEnabled(true);
      hapticFeedback('success');
    } else {
      hapticFeedback('error');
    }
  };

  const handleAddToHomeScreen = async () => {
    hapticFeedback('medium');
    addToHomeScreen();
    // Re-check status after a short delay
    setTimeout(() => {
      checkHomeScreenStatus().then(setHomeScreenStatus);
    }, 1500);
  };

  const handleRequestWriteAccess = async () => {
    hapticSelection();
    const granted = await requestWriteAccess();
    setWriteAccessGranted(granted);
    hapticFeedback(granted ? 'success' : 'error');
  };

  useEffect(() => {
    if (!user) return;
    const dbPhoto = (user as any).profile_photo_url;
    if (dbPhoto) {
      setProfilePhoto(dbPhoto);
      return;
    }
    // Use getUserData() from telegram-auth instead of raw window access
    const tgUser = getUserData();
    if (tgUser?.photo_url) {
      setProfilePhoto(tgUser.photo_url);
    }
  }, [user]);

  useEffect(() => {
    if (user?.birth_date) {
      const months = [
        'января',
        'февраля',
        'марта',
        'апреля',
        'мая',
        'июня',
        'июля',
        'августа',
        'сентября',
        'октября',
        'ноября',
        'декабря',
      ];
      const d = new Date(user.birth_date);
      setFormattedBirthDate(`${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`);
    } else {
      setFormattedBirthDate('Не указано');
    }
  }, [user]);

  const handlePINChange = async (pin: string) => {
    const success = await setupPIN(pin);
    if (success) {
      hapticFeedback('success');
      setShowPINChange(false);
    } else {
      hapticFeedback('error');
    }
    return success;
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingPhoto(true);
    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', 'profile_photo');
        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        let photoUrl = dataUrl;
        if (uploadRes.ok) {
          const ud = await uploadRes.json();
          if (ud.url) photoUrl = ud.url;
        }
        const updateRes = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ profile_photo_url: photoUrl }),
        });
        if (updateRes.ok) {
          hapticFeedback('success');
          setProfilePhoto(photoUrl);
        } else {
          setProfilePhoto(dataUrl);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      hapticFeedback('error');
      console.error('Ошибка загрузки фото:', err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUpdateProfile = async (field: string, value: string) => {
    if (!token) return false;
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [field]: value }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        hapticFeedback('success');
        updateUser(data.user);
        return true;
      }
    } catch (err) {
      hapticFeedback('error');
      console.error(err);
    }
    return false;
  };

  if (!user) return null;

  const displayName = user?.name
    ? `${user.name}${user.family_name ? ' ' + user.family_name : ''}`
    : 'Пользователь';

  const getRoleInfo = () => {
    if (!user) return null;
    const roleMap: Record<string, { label: string; color: string }> = {
      admin: { label: 'Администратор', color: 'text-red-400' },
      regional_hr: { label: 'Региональный HR', color: 'text-purple-400' },
      city_hr: { label: 'Городской HR', color: 'text-teal-400' },
      regional_manager: { label: 'Региональный менеджер', color: 'text-blue-400' },
      hr_manager: { label: 'HR менеджер', color: 'text-purple-400' },
      view_only: { label: 'Только просмотр', color: 'text-yellow-400' },
      user: { label: 'Пользователь', color: 'text-blue-400' },
    };
    return roleMap[user.role] || roleMap.user;
  };

  const roleInfo = getRoleInfo();

  const glassStyle = {
    background: 'rgba(180, 180, 185, 0.55)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
    borderTop: '1px solid rgba(255,255,255,0.38)',
    borderBottom: '1px solid rgba(255,255,255,0.38)',
  };

  const biometricLabel =
    getBiometricType() === 'face'
      ? 'Face ID'
      : getBiometricType() === 'finger'
        ? 'Touch ID'
        : 'Биометрия';

  return (
    <div className="min-h-screen bg-[#1c1c1e] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#1c1c1e]/80 backdrop-blur-md border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <h1 className="text-xl font-semibold text-center text-[#d7d7d7]">Профиль</h1>
      </div>

      <div
        className="px-4 space-y-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        {/* Photo + Name */}
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-white/10 border-2 border-gray-600/50 overflow-hidden flex items-center justify-center">
              {profilePhoto ? (
                <img src={profilePhoto} alt="Фото" className="w-full h-full object-cover" />
              ) : (
                <User size={40} className="text-gray-400" />
              )}
            </div>
            <button
              onClick={() => {
                hapticSelection();
                photoInputRef.current?.click();
              }}
              disabled={uploadingPhoto}
              className="absolute bottom-0 right-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center border-2 border-[#2C2C2E]"
            >
              <Camera size={14} className="text-white" />
            </button>
          </div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <div className="text-center">
            <p className="text-lg font-semibold text-[#d7d7d7]">{displayName}</p>
            {uploadingPhoto && <p className="text-xs text-gray-400 mt-1">Загрузка фото...</p>}
            {roleInfo && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full mt-2 border ${roleInfo.color}`}
              >
                <Shield size={12} />
                <span className="text-xs font-medium">{roleInfo.label}</span>
              </div>
            )}
          </div>
        </div>

        {/* User Info */}
        <div className="rounded-3xl p-5 space-y-4" style={glassStyle}>
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Личная информация
          </h2>
          {/* Name */}
          <div className="flex items-start gap-3">
            <User size={18} className="text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="text-xs text-gray-500 mb-0.5">Имя</div>
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={nameValue}
                    onChange={(e) => setNameValue(e.target.value)}
                    className="flex-1 bg-white/10 border border-gray-600/40 rounded-lg px-2 py-1 text-sm text-[#d7d7d7] outline-none"
                  />
                  <button
                    onClick={async () => {
                      await handleUpdateProfile('name', nameValue);
                      setEditingName(false);
                    }}
                    className="text-green-400"
                  >
                    <Check size={16} />
                  </button>
                  <button onClick={() => setEditingName(false)} className="text-gray-400">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="text-sm font-medium text-[#d7d7d7]">
                    {user?.name || 'Не указано'}
                  </div>
                  <button
                    onClick={() => {
                      setNameValue(user?.name || '');
                      setEditingName(true);
                    }}
                    className="text-blue-400"
                  >
                    <Edit2 size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-gray-700/30" />
          {/* Family Name */}
          <div className="flex items-start gap-3">
            <User size={18} className="text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="text-xs text-gray-500 mb-0.5">Фамилия</div>
              {editingFamilyName ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={familyNameValue}
                    onChange={(e) => setFamilyNameValue(e.target.value)}
                    className="flex-1 bg-white/10 border border-gray-600/40 rounded-lg px-2 py-1 text-sm text-[#d7d7d7] outline-none"
                  />
                  <button
                    onClick={async () => {
                      await handleUpdateProfile('family_name', familyNameValue);
                      setEditingFamilyName(false);
                    }}
                    className="text-green-400"
                  >
                    <Check size={16} />
                  </button>
                  <button onClick={() => setEditingFamilyName(false)} className="text-gray-400">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="text-sm font-medium text-[#d7d7d7]">
                    {user?.family_name || 'Не указано'}
                  </div>
                  <button
                    onClick={() => {
                      setFamilyNameValue(user?.family_name || '');
                      setEditingFamilyName(true);
                    }}
                    className="text-blue-400"
                  >
                    <Edit2 size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-gray-700/30" />
          {/* Birth Date */}
          <div className="flex items-start gap-3">
            <Calendar size={18} className="text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="text-xs text-gray-500 mb-0.5">Дата рождения</div>
              {editingBirthDate ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    type="date"
                    value={birthDateValue}
                    onChange={(e) => setBirthDateValue(e.target.value)}
                    className="flex-1 bg-white/10 border border-gray-600/40 rounded-lg px-2 py-1 text-sm text-[#d7d7d7] outline-none"
                  />
                  <button
                    onClick={async () => {
                      await handleUpdateProfile('birth_date', birthDateValue);
                      setEditingBirthDate(false);
                    }}
                    className="text-green-400"
                  >
                    <Check size={16} />
                  </button>
                  <button onClick={() => setEditingBirthDate(false)} className="text-gray-400">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="text-sm font-medium text-[#d7d7d7]">{formattedBirthDate}</div>
                  <button
                    onClick={() => {
                      setBirthDateValue(user?.birth_date || '');
                      setEditingBirthDate(true);
                    }}
                    className="text-blue-400"
                  >
                    <Edit2 size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Admin Button */}
        {isAdmin() && (
          <button
            onClick={() => {
              hapticSelection();
              navigate({ page: 'admin-users' });
            }}
            className="w-full flex items-center justify-center gap-3 py-4 px-4 rounded-3xl transition-all"
            style={glassStyle}
          >
            <UserCog size={20} className="text-blue-400" />
            <span className="text-sm font-medium text-[#d7d7d7]">Админ-панель</span>
          </button>
        )}

        {/* Security */}
        <div className="rounded-3xl p-5" style={glassStyle}>
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Безопасность
          </h2>
          <div className="space-y-2">
            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="w-full flex items-center justify-between gap-3 py-3 px-4 bg-white/10 border border-gray-600/40 rounded-2xl"
            >
              <div className="flex items-center gap-3">
                {theme === 'dark' ? (
                  <Moon size={18} className="text-blue-400" />
                ) : (
                  <Sun size={18} className="text-yellow-400" />
                )}
                <span className="text-sm font-medium text-[#d7d7d7]">Тема оформления</span>
              </div>
              <span className="text-xs text-gray-400">
                {theme === 'dark' ? 'Тёмная' : 'Светлая'}
              </span>
            </button>

            {/* Biometric toggle */}
            {biometricAvailable && (
              <button
                onClick={handleToggleBiometric}
                className={`w-full flex items-center justify-between gap-3 py-3 px-4 border rounded-2xl transition-colors ${
                  biometricEnabled
                    ? 'bg-green-600/20 border-green-500/30'
                    : 'bg-white/10 border-gray-600/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Fingerprint
                    size={18}
                    className={biometricEnabled ? 'text-green-400' : 'text-gray-400'}
                  />
                  <span className="text-sm font-medium text-[#d7d7d7]">{biometricLabel}</span>
                </div>
                <span
                  className={`text-xs font-medium ${biometricEnabled ? 'text-green-400' : 'text-gray-500'}`}
                >
                  {biometricEnabled ? 'Включён' : 'Выключен'}
                </span>
              </button>
            )}

            {/* PIN change */}
            <button
              onClick={() => {
                hapticSelection();
                setShowPINChange(true);
              }}
              className="w-full flex items-center gap-3 py-3 px-4 bg-blue-600/20 border border-blue-500/30 rounded-2xl text-blue-400"
            >
              <Lock size={18} />
              <span className="text-sm font-medium">Изменить PIN-код</span>
            </button>

            {/* Request write access */}
            <button
              onClick={handleRequestWriteAccess}
              className={`w-full flex items-center gap-3 py-3 px-4 border rounded-2xl transition-colors ${
                writeAccessGranted
                  ? 'bg-green-600/20 border-green-500/30 text-green-400'
                  : 'bg-white/10 border-gray-600/40 text-gray-300'
              }`}
            >
              <Smartphone size={18} />
              <span className="text-sm font-medium">
                {writeAccessGranted ? 'Уведомления разрешены ✓' : 'Разрешить уведомления'}
              </span>
            </button>
          </div>
        </div>

        {/* Home Screen */}
        {(homeScreenStatus === 'missed' || homeScreenStatus === 'unknown') && (
          <button
            onClick={handleAddToHomeScreen}
            className="w-full flex items-center gap-3 py-4 px-4 rounded-3xl transition-all"
            style={glassStyle}
          >
            <HomeIcon size={20} className="text-blue-400" />
            <div className="flex-1 text-left">
              <span className="text-sm font-medium text-[#d7d7d7] block">Добавить на экран</span>
              <span className="text-xs text-gray-400">Быстрый доступ к приложению</span>
            </div>
          </button>
        )}
        {homeScreenStatus === 'added' && (
          <div className="flex items-center gap-3 py-3 px-4 bg-green-600/10 border border-green-500/20 rounded-3xl">
            <HomeIcon size={18} className="text-green-400" />
            <span className="text-sm text-green-400">Уже на главном экране ✓</span>
          </div>
        )}

        {/* Telegram Info */}
        {(tgPlatform || tgVersion) && (
          <div className="rounded-3xl p-4" style={glassStyle}>
            <div className="flex items-center gap-2 mb-2">
              <Info size={15} className="text-gray-500" />
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Telegram
              </h2>
            </div>
            <div className="space-y-1">
              {tgPlatform && (
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Платформа</span>
                  <span className="text-xs text-gray-400">{tgPlatform}</span>
                </div>
              )}
              {tgVersion && (
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Версия API</span>
                  <span className="text-xs text-gray-400">{tgVersion}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={() => {
            hapticFeedback('warning');
            logout();
          }}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-red-600/20 border border-red-500/30 rounded-2xl text-red-400"
        >
          <LogOut size={18} />
          <span className="text-sm font-medium">Выйти из аккаунта</span>
        </button>
      </div>

      <PINModal
        isOpen={showPINChange}
        onClose={() => setShowPINChange(false)}
        onSubmit={handlePINChange}
        title="Изменить PIN-код"
        description="Установите новый 4-значный PIN"
        mode="setup"
      />
    </div>
  );
}
