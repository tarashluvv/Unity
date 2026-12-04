'use client';

import { useMemo, useState } from 'react';
import { Home, FolderOpen, CheckSquare, User, Plus } from 'lucide-react';
import { useNavigation, type PageState } from '@/contexts/NavigationContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { ExpandableTabs, type TabItem } from '@/components/ui/expandable-tabs';
import QuickActionsSheet from '@/components/QuickActionsSheet';
import CreateTaskModal from '@/components/CreateTaskModal';
import CreateEventModal from '@/components/CreateEventModal';
import UploadFileModal from '@/components/UploadFileModal';
import QRScanner from '@/components/QRScanner';
import { hapticSelection, hapticFeedback, showPopup, showAlert, openLink } from '@/lib/telegram-auth';

const campaignPages = new Set<PageState['page']>([
  'campaigns', 'campaign-detail', 'region-detail', 'campaign-files', 'city-campaigns', 'city-files',
]);
const adminPages = new Set<PageState['page']>(['admin-users', 'admin-activity']);

export default function DesktopNav() {
  const { current, navigate } = useNavigation();
  const { token, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [scanQROpen, setScanQROpen] = useState(false);

  const tabs: TabItem[] = useMemo(() => ([
    { title: 'Главная', icon: Home },
    { title: 'Файлы', icon: FolderOpen },
    { title: 'Задачи', icon: CheckSquare },
    { title: 'Профиль', icon: User },
    { type: 'separator' },
    { title: 'Действия', icon: Plus },
  ]), []);

  const activeIndex = useMemo(() => {
    if (current.page === 'home') return 0;
    if (campaignPages.has(current.page)) return 1;
    if (current.page === 'tasks') return 2;
    if (current.page === 'profile' || adminPages.has(current.page)) return 3;
    return null;
  }, [current.page]);

  const onChange = (index: number | null) => {
    if (index === null) return;
    hapticSelection();
    if (index === 0) navigate({ page: 'home' });
    else if (index === 1) navigate({ page: 'campaigns' });
    else if (index === 2) navigate({ page: 'tasks' });
    else if (index === 3) navigate({ page: 'profile' });
    else if (index === 5) setSheetOpen(true);
  };

  const handleQRScan = async (data: string) => {
    setScanQROpen(false);
    try {
      if (data.startsWith('login-request:')) {
        const requestId = data.replace('login-request:', '').trim();
        if (!requestId) return;
        if (!isAdmin()) { await showAlert('Только администратор может подтверждать вход по QR.'); return; }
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
          if (res.ok) { hapticFeedback('success'); await showAlert(ok === 'approve' ? 'Вход подтверждён' : 'Запрос отклонён'); }
          else { hapticFeedback('error'); await showAlert(d.error || 'Ошибка подтверждения'); }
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
        } else { hapticFeedback('error'); await showAlert('Файл не найден в системе или нет доступа.'); }
      } else {
        const isHttp = /^https?:\/\//i.test(data);
        const btn = await showPopup({ title: 'QR-код', message: data.slice(0, 200), buttons: [...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []), { id: 'close', type: 'close' as const }] });
        if (btn === 'open' && isHttp) openLink(data);
      }
    } catch {
      const isHttp = /^https?:\/\//i.test(data);
      const btn = await showPopup({ title: 'QR-код', message: data.slice(0, 200), buttons: [...(isHttp ? [{ id: 'open', type: 'default' as const, text: '🌐 Открыть ссылку' }] : []), { id: 'close', type: 'close' as const }] });
      if (btn === 'open' && isHttp) openLink(data);
    }
  };

  const refresh = () => queryClient.invalidateQueries();

  return (
    <>
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
        <ExpandableTabs tabs={tabs} activeIndex={activeIndex} onChange={onChange} />
      </div>

      <QuickActionsSheet isOpen={sheetOpen} onClose={() => setSheetOpen(false)} onCreateTask={() => setCreateTaskOpen(true)} onCreateEvent={() => setCreateEventOpen(true)} onUploadFile={() => setUploadFileOpen(true)} onScanQR={() => setScanQROpen(true)} />
      <CreateTaskModal isOpen={createTaskOpen} onClose={() => setCreateTaskOpen(false)} onSuccess={refresh} token={token} />
      {createEventOpen && <CreateEventModal onClose={() => setCreateEventOpen(false)} onSuccess={() => { setCreateEventOpen(false); refresh(); }} />}
      <UploadFileModal isOpen={uploadFileOpen} onClose={() => setUploadFileOpen(false)} onSuccess={refresh} token={token} />
      <QRScanner isOpen={scanQROpen} onClose={() => setScanQROpen(false)} onScan={handleQRScan} />
    </>
  );
}
