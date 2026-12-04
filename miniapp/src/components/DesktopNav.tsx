'use client';

import { useMemo, useState } from 'react';
import { Home, FolderOpen, CheckSquare, User, Plus, ListTodo, CalendarDays, Upload, ScanLine, X } from 'lucide-react';
import { useNavigation, type PageState } from '@/contexts/NavigationContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { ExpandableTabs, type TabItem } from '@/components/ui/expandable-tabs';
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
  const { token, isAdmin, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [scanQROpen, setScanQROpen] = useState(false);

  const tabs: TabItem[] = useMemo(() => ([
    { title: 'Главная', icon: Home },
    { title: 'Файлы', icon: FolderOpen },
    { title: 'Задачи', icon: CheckSquare },
    { title: 'Профиль', icon: User },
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
    setActionsOpen(false);
    if (index === 0) navigate({ page: 'home' });
    else if (index === 1) navigate({ page: 'campaigns' });
    else if (index === 2) navigate({ page: 'tasks' });
    else if (index === 3) navigate({ page: 'profile' });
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

  const actions = [
    { key: 'task', label: 'Задача', icon: ListTodo, show: true, onClick: () => setCreateTaskOpen(true) },
    { key: 'event', label: 'Событие', icon: CalendarDays, show: true, onClick: () => setCreateEventOpen(true) },
    { key: 'upload', label: 'Загрузить', icon: Upload, show: hasPermission('can_upload'), onClick: () => setUploadFileOpen(true) },
    { key: 'scan', label: 'Сканер', icon: ScanLine, show: true, onClick: () => setScanQROpen(true) },
  ].filter(a => a.show);

  return (
    <>
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
        <div className="flex items-center gap-2 rounded-2xl border border-gray-700/60 bg-[#1c1c1e] p-1 shadow-sm">
          <ExpandableTabs tabs={tabs} activeIndex={activeIndex} onChange={onChange} className="border-0 bg-transparent shadow-none p-0" />
          <div className="mx-1 h-[24px] w-[1.2px] bg-gray-700" aria-hidden="true" />
          <div className={`flex items-center gap-1 overflow-hidden transition-all duration-300 ease-out ${actionsOpen ? 'max-w-[520px] opacity-100' : 'max-w-10 opacity-100'}`}>
            <button
              onClick={() => { hapticSelection(); setActionsOpen(v => !v); }}
              className={`flex items-center rounded-xl px-2 py-2 text-sm font-medium transition-all duration-300 ${actionsOpen ? 'bg-white/10 text-white gap-2 px-3' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}`}
              title="Действия"
            >
              {actionsOpen ? <X size={20} /> : <Plus size={20} />}
              <span className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${actionsOpen ? 'max-w-24 opacity-100' : 'max-w-0 opacity-0'}`}>Закрыть</span>
            </button>
            {actionsOpen && actions.map(({ key, label, icon: Icon, onClick }) => (
              <button
                key={key}
                onClick={() => { hapticFeedback('medium'); onClick(); setActionsOpen(false); }}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-300 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <CreateTaskModal isOpen={createTaskOpen} onClose={() => setCreateTaskOpen(false)} onSuccess={refresh} token={token} />
      {createEventOpen && <CreateEventModal onClose={() => setCreateEventOpen(false)} onSuccess={() => { setCreateEventOpen(false); refresh(); }} />}
      <UploadFileModal isOpen={uploadFileOpen} onClose={() => setUploadFileOpen(false)} onSuccess={refresh} token={token} />
      <QRScanner isOpen={scanQROpen} onClose={() => setScanQROpen(false)} onScan={handleQRScan} />
    </>
  );
}
