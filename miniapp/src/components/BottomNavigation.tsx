'use client';

import { useEffect, useState } from 'react';
import { useNavigation, type PageState } from '@/contexts/NavigationContext';
import { Home, FolderOpen, CheckSquare, User, Plus } from 'lucide-react';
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
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [scanQROpen, setScanQROpen] = useState(false);

  // ── Detect Telegram MainButton visibility ──────────────────────────────
  // When any page shows the MainButton, push our nav up by 56 px so it
  // doesn't overlap the native button (which sits at the very bottom).
  const [mainButtonVisible, setMainButtonVisible] = useState(false);

  useEffect(() => {
    const poll = setInterval(() => {
      const webApp = getTelegramWebApp();
      setMainButtonVisible(webApp?.MainButton?.isVisible ?? false);
    }, 1000);
    return () => clearInterval(poll);
  }, []);
  // ─────────────────────────────────────────────────────────────────────

  const handleQRScan = async (data: string) => {
    setScanQROpen(false);
    try {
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
      // Not a URL or parsing/network issue — show raw content and allow opening if it's a link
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
      {/* Floating nav container — rises 56 px when Telegram MainButton is visible */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 flex items-end justify-center gap-3 px-4 transition-all duration-200"
        style={{
          paddingBottom: mainButtonVisible
            ? 'calc(env(safe-area-inset-bottom) + 72px)'
            : 'calc(env(safe-area-inset-bottom) + 16px)',
        }}
      >
        {/* Main pill */}
        <div
          className="flex items-center gap-1 px-3 py-2 rounded-[40px]"
          style={{
            background: 'rgba(180, 180, 185, 0.55)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
            borderTop: '1px solid rgba(255,255,255,0.38)',
            borderBottom: '1px solid rgba(255,255,255,0.38)',
          }}
        >
          {navItems.map(({ state, icon: Icon }) => {
            const active = isActive(state.page);
            return (
              <button
                key={state.page}
                onClick={() => {
                  if (current.page !== state.page) {
                    hapticSelection();
                    navigate(state);
                  }
                }}
                className="flex items-center justify-center w-14 h-14 rounded-full transition-all"
                style={
                  active ? { background: '#ffffff', boxShadow: '0 2px 12px rgba(0,0,0,0.18)' } : {}
                }
              >
                <Icon
                  size={24}
                  strokeWidth={active ? 2.5 : 2}
                  color={active ? '#1a1a1a' : 'rgba(255,255,255,0.85)'}
                />
              </button>
            );
          })}
        </div>

        {/* Separate + button */}
        <button
          onClick={() => {
            hapticFeedback('medium');
            setSheetOpen(true);
          }}
          className="flex items-center justify-center w-18 h-18 rounded-full flex-shrink-0 transition-all active:scale-95"
          style={{
            background: 'rgba(180, 180, 185, 0.55)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
            borderTop: '1px solid rgba(255,255,255,0.38)',
            borderBottom: '1px solid rgba(255,255,255,0.38)',
          }}
        >
          <Plus size={26} strokeWidth={2.5} color="rgba(255,255,255,0.9)" />
        </button>
      </div>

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
