'use client';

import { useEffect, useRef } from 'react';
import { Plus, FolderUp, CalendarDays, X, ScanLine } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { hapticFeedback, hapticSelection } from '@/lib/telegram-auth';

interface QuickActionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTask: () => void;
  onCreateEvent: () => void;
  onUploadFile: () => void;
  onScanQR: () => void;
}

export default function QuickActionsSheet({
  isOpen,
  onClose,
  onCreateTask,
  onCreateEvent,
  onUploadFile,
  onScanQR,
}: QuickActionsSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const { hasPermission } = useAuth();

  // Close on backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Haptic on open
  useEffect(() => {
    if (isOpen) hapticSelection();
  }, [isOpen]);

  const allActions = [
    {
      icon: Plus,
      label: 'Создать задачу',
      description: 'Добавить новую задачу',
      onClick: onCreateTask,
      iconBg: 'bg-blue-500/20',
      iconColor: 'text-blue-400',
      borderColor: 'border-blue-500/20',
      show: true,
    },
    {
      icon: CalendarDays,
      label: 'Новое событие',
      description: 'Создать мероприятие',
      onClick: onCreateEvent,
      iconBg: 'bg-orange-500/20',
      iconColor: 'text-orange-400',
      borderColor: 'border-orange-500/20',
      show: true,
    },
    {
      icon: FolderUp,
      label: 'Загрузить файл',
      description: 'Прикрепить файл или документ',
      onClick: onUploadFile,
      iconBg: 'bg-green-500/20',
      iconColor: 'text-green-400',
      borderColor: 'border-green-500/20',
      show: hasPermission('can_upload'),
    },
    {
      icon: ScanLine,
      label: 'Сканировать QR',
      description: 'Открыть сканер QR-кода файла',
      onClick: onScanQR,
      iconBg: 'bg-purple-500/20',
      iconColor: 'text-purple-400',
      borderColor: 'border-purple-500/20',
      show: true,
    },
  ];

  // Filter actions based on permissions
  const actions = allActions.filter((action) => action.show);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
        onClick={handleBackdropClick}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl bg-[#1c1c1e] border-t border-gray-700/50 px-5 pb-10 pt-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
      >
        {/* Handle bar */}
        <div className="w-10 h-1 bg-gray-600 rounded-full mx-auto mb-5" />

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-[#d7d7d7]">Быстрые действия</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400 hover:text-gray-200 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {actions.map(
            ({ icon: Icon, label, description, onClick, iconBg, iconColor, borderColor }) => (
              <button
                key={label}
                onClick={() => {
                  hapticFeedback('light');
                  onClick();
                  onClose();
                }}
                className={`w-full flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-gray-700/50 hover:bg-white/10 active:scale-[0.98] transition-all`}
              >
                <div
                  className={`w-11 h-11 flex items-center justify-center rounded-xl ${iconBg} border ${borderColor} flex-shrink-0`}
                >
                  <Icon size={22} className={iconColor} strokeWidth={2} />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-[#d7d7d7]">{label}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{description}</div>
                </div>
              </button>
            )
          )}
        </div>
      </div>
    </>
  );
}
