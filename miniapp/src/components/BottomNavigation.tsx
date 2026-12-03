'use client';

import { useEffect, useState } from 'react';
import { useNavigation, type PageState } from '@/contexts/NavigationContext';
import { Home, FolderOpen, CheckSquare, User, Plus, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import QuickActionsSheet from '@/components/QuickActionsSheet';
import CreateTaskModal from '@/components/CreateTaskModal';
import CreateEventModal from '@/components/CreateEventModal';
import UploadFileModal from '@/components/UploadFileModal';
import QRScanner from '@/components/QRScanner';
import {
  hapticSelection,
  hapticFeedback,
  showPopup,
  showAlert,
  openLink,
  getTelegramWebApp,
  showMainButton,
  hideMainButton,
  showSecondaryButton,
  hideSecondaryButton,
  setBottomBarColor,
} from '@/lib/telegram-auth';

type SimpleState = Extract<PageState, { page: 'home' | 'campaigns' | 'tasks' | 'profile' }>;

interface NavItem {
  state: SimpleState;
  icon: React.ComponentType<{ size: number; strokeWidth: number; color: string }>;
}

const navItems: NavItem[] = [
  { state: { page: 'home' }, icon: Home },
  { state: { page: 'campaigns' }, icon: FolderOpen },
  { state: { page: 'tasks' }, icon: CheckSquare },
  { state: { page: 'profile' }, icon: User },
];

const campaignPages = new Set([
  'campaigns',
  'campaign-detail',
  'region-detail',
  'campaign-files',
  'city-files',
  'city-campaigns',
]);
const adminPages = new Set(['admin-users', 'admin-activity']);

export default function BottomNavigation() {
  const { current, navigate } = useNavigation();
  const { token, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [scanQROpen, setScanQROpen] = useState(false);

  // Native Telegram buttons: Secondary = Menu, Main = Actions
  useEffect(() => {
    setBottomBarColor('#000000');
    if (sheetOpen || navOpen) {
      hideMainButton();
      hideSecondaryButton();
      return;
    }
    showSecondaryButton('☰ Меню', () => {
      hapticSelection();
      setNavOpen(true);
    });
    showMainButton('＋ Действия', () => {
      hapticFeedback('medium');
      setSheetOpen(true);
    });
    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
  }, [sheetOpen, navOpen, current.page]);

  const handleQRScan = async (data: string) => {
    setScanQROpen(false);
    try {
      if (data.startsWith('login-request:')) {
        const requestId = data.replace('login-request:', '').trim();
        if (!requestId) return;
        if (!isAdmin()) {
          await showAlert('Только администратор может подтверждать вход по QR.');
          return;
        }
        const ok = await showPopup({
          title: 'Подтвердить вход?',
          message: `Запрос входа: ${requestId.slice(0, 8)}...`,
          buttons: [
            { id: 'approve', type: 'default', text: 'Подтвердить' },
            { id: 'reject', type: 'destructive', text: 'Отклонить' },
            { type: 'cancel' },
          ],
        });
        if (ok === 'approve' || ok === 'reject') {
          const res = await fetch('/api/auth/password-login/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ request_id: requestId, action: ok === 'approve' ? 'approve' : 'reject' }),
          });
          const d = await res.json().catch(() => ({}));
          if (res.ok) {
            hapticFeedback('success');
            await showAlert(ok === 'approve' ? 'Вход подтверждён' : 'Запрос отклонён');
          } else {
            hapticFeedback('error');
            await showAlert(d.error || 'Ошибка подтверждения');
          }
        }
        return;
      }

      const parsed = new URL(data);
      const qrType = parsed.searchParams.get('qr');
      const fileId = parsed.searchParams.get('fileId');

      if (qrType === 'file' && fileId) {
        const res = await fetch(`/api/files/${fileId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const d = await res.json().catch(() => ({}));

        if (res.ok && d.file) {
          hapticFeedback('success');
          const btn = await showPopup({
            title: '📄 Файл найден',
            message: d.file.file_name || `Файл #${fileId}`,
            buttons: [
              ...(d.file.file_url
                ? [{ id: 'open', type: 'default' as const, text: '🔗 Открыть файл' }]
                : []),
              { id: 'close', type: 'close' as const },
            ],
          });
          if (btn === 'open' && d.file.file_url) {
            openLink(d.file.file_url);
          }
        } else {
          hapticFeedback('error');
          await showAlert('Файл не найден в системе или нет доступа.');
        }
      } else {
        hapticFeedback('medium');
        const isHttp = /^https?:\/\//i.test(data);
        const btn = await showPopup({
          title: 'QR-код',
          message: data.slice(0, 200),
          buttons: [
            ...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []),
            { id: 'close', type: 'close' as const },
          ],
        });
        if (btn === 'open' && isHttp) openLink(data);
      }
    } catch {
      hapticFeedback('medium');
      const isHttp = /^https?:\/\//i.test(data);
      const btn = await showPopup({
        title: 'QR-код',
        message: data.slice(0, 200),
        buttons: [
          ...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []),
          { id: 'close', type: 'close' as const },
        ],
      });
      if (btn === 'open' && isHttp) openLink(data);
    }
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries();
  };

  const isActive = (page: PageState['page']): boolean => {
    if (current.page === page) return true;
    if (page === 'campaigns' && campaignPages.has(current.page)) return true;
    if (page === 'profile' && adminPages.has(current.page)) return true;
    return false;
  };

  return (
    <>
      {navOpen && (
        <div className="fixed inset-0 bg-gray-600 z-50 backdrop-blur-sm" onClick={() => setNavOpen(false)}>
          <div
            className="fixed bottom-0 left-0 right-0 rounded-t-3xl bg-[#1c1c1e] border-t border-gray-800 px-5 pt-4 z-50"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-gray-600 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#d7d7d7]">Навигация</h2>
              <button onClick={() => setNavOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2">
              {navItems.map(({ state, icon: Icon }) => {
                const active = isActive(state.page);
                const labels: Record<string, string> = { home: 'Главная', campaigns: 'Файлы', tasks: 'Задачи', profile: 'Профиль' };
                return (
                  <button
                    key={state.page}
                    onClick={() => {
                      hapticSelection();
                      navigate(state);
                      setNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border transition-all ${
                      active ? 'bg-blue-500/15 border-blue-500/30' : 'bg-white/5 border-gray-700/50'
                    }`}
                  >
                    <Icon size={22} strokeWidth={active ? 2.5 : 2} color={active ? '#60a5fa' : 'rgba(255,255,255,0.85)'} />
                    <span className={`text-sm font-semibold ${active ? 'text-blue-300' : 'text-[#d7d7d7]'}`}>
                      {labels[state.page] || state.page}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <QuickActionsSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreateTask={() => setCreateTaskOpen(true)}
        onCreateEvent={() => setCreateEventOpen(true)}
        onUploadFile={() => setUploadFileOpen(true)}
        onScanQR={() => setScanQROpen(true)}
      />

      <CreateTaskModal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        onSuccess={handleRefresh}
        token={token}
      />

      {createEventOpen && (
        <CreateEventModal
          onClose={() => setCreateEventOpen(false)}
          onSuccess={() => {
            setCreateEventOpen(false);
            handleRefresh();
          }}
        />
      )}

      <UploadFileModal
        isOpen={uploadFileOpen}
        onClose={() => setUploadFileOpen(false)}
        onSuccess={handleRefresh}
        token={token}
      />

      <QRScanner isOpen={scanQROpen} onClose={() => setScanQROpen(false)} onScan={handleQRScan} />
    </>
  );
}
