'use client';

import { useState } from 'react';
import { useNavigation, type PageState } from '@/contexts/NavigationContext';
import { Home, FolderOpen, CheckSquare, User, Plus, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import QuickActionsSheet from '@/components/QuickActionsSheet';
import CreateTaskModal from '@/components/CreateTaskModal';
import CreateEventModal from '@/components/CreateEventModal';
import UploadFileModal from '@/components/UploadFileModal';
import QRScanner from '@/components/QRScanner';
import { hapticSelection, hapticFeedback, showPopup, showAlert, openLink } from '@/lib/telegram-auth';

type SimpleState = Extract<PageState, { page: 'home' | 'campaigns' | 'tasks' | 'profile' }>;

const navItems: { state: SimpleState; icon: any; label: string }[] = [
  { state: { page: 'home' }, icon: Home, label: 'Главная' },
  { state: { page: 'campaigns' }, icon: FolderOpen, label: 'Файлы' },
  { state: { page: 'tasks' }, icon: CheckSquare, label: 'Задачи' },
  { state: { page: 'profile' }, icon: User, label: 'Профиль' },
];

const campaignPages = new Set<PageState['page']>([
  'campaigns', 'campaign-detail', 'region-detail', 'campaign-files', 'city-campaigns', 'city-files',
]);
const adminPages = new Set<PageState['page']>(['admin-users', 'admin-activity']);

export default function SideNavigation() {
  const { current, navigate } = useNavigation();
  const { token, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [scanQROpen, setScanQROpen] = useState(false);

  const isActive = (page: PageState['page']): boolean => {
    if (current.page === page) return true;
    if (page === 'campaigns' && campaignPages.has(current.page)) return true;
    if (page === 'profile' && adminPages.has(current.page)) return true;
    return false;
  };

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
        const res = await fetch(`/api/files/${fileId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.file) {
          hapticFeedback('success');
          const btn = await showPopup({
            title: '📄 Файл найден',
            message: d.file.file_name || `Файл #${fileId}`,
            buttons: [...(d.file.file_url ? [{ id: 'open', type: 'default' as const, text: '🔗 Открыть файл' }] : []), { id: 'close', type: 'close' as const }],
          });
          if (btn === 'open' && d.file.file_url) openLink(d.file.file_url);
        } else {
          hapticFeedback('error');
          await showAlert('Файл не найден в системе или нет доступа.');
        }
      } else {
        const isHttp = /^https?:\/\//i.test(data);
        const btn = await showPopup({
          title: 'QR-код',
          message: data.slice(0, 200),
          buttons: [...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []), { id: 'close', type: 'close' as const }],
        });
        if (btn === 'open' && isHttp) openLink(data);
      }
    } catch {
      const isHttp = /^https?:\/\//i.test(data);
      const btn = await showPopup({
        title: 'QR-код',
        message: data.slice(0, 200),
        buttons: [...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []), { id: 'close', type: 'close' as const }],
      });
      if (btn === 'open' && isHttp) openLink(data);
    }
  };

  const refresh = () => queryClient.invalidateQueries();

  return (
    <>
      <aside className="flex fixed left-0 top-0 bottom-0 w-64 bg-[#1c1c1e] border-r border-gray-800 z-40 flex-col p-4">
        <div className="text-lg font-semibold text-[#d7d7d7] px-2 py-4">Unity</div>
        <nav className="flex-1 space-y-1">
          {navItems.map(({ state, icon: Icon, label }) => {
            const active = isActive(state.page);
            return (
              <button
                key={state.page}
                onClick={() => { hapticSelection(); navigate(state); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${active ? 'bg-white/10 text-white' : 'text-gray-300 hover:bg-white/5'}`}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
        <button
          onClick={() => setSheetOpen(true)}
          className="mt-2 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-300 hover:bg-white/5"
        >
          <Plus size={20} /> <span>Действия</span>
        </button>
      </aside>

      <QuickActionsSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreateTask={() => setCreateTaskOpen(true)}
        onCreateEvent={() => setCreateEventOpen(true)}
        onUploadFile={() => setUploadFileOpen(true)}
        onScanQR={() => setScanQROpen(true)}
      />
      <CreateTaskModal isOpen={createTaskOpen} onClose={() => setCreateTaskOpen(false)} onSuccess={refresh} token={token} />
      {createEventOpen && <CreateEventModal onClose={() => setCreateEventOpen(false)} onSuccess={() => { setCreateEventOpen(false); refresh(); }} />}
      <UploadFileModal isOpen={uploadFileOpen} onClose={() => setUploadFileOpen(false)} onSuccess={refresh} token={token} />
      <QRScanner isOpen={scanQROpen} onClose={() => setScanQROpen(false)} onScan={handleQRScan} />
    </>
  );
}
