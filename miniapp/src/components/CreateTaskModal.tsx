'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Calendar, UserCheck, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import {
  showMainButton,
  hideMainButton,
  setMainButtonProgress,
  showSecondaryButton,
  hideSecondaryButton,
  hapticFeedback,
  isDesktopApp,
} from '@/lib/telegram-auth';

interface User {
  id: number;
  name: string;
  family_name: string;
  role: string;
}

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  token?: string | null;
}

export default function CreateTaskModal({ isOpen, onClose, onSuccess }: CreateTaskModalProps) {
  const { token, isAdmin } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState<number | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submitRef = useRef<() => void>(() => {});

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users-for-assign'],
    queryFn: async () => {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.users || [];
    },
    enabled: !!token && isAdmin(),
  });

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase();
    return u.name?.toLowerCase().includes(q) || u.family_name?.toLowerCase().includes(q);
  });

  const selectedUser = users.find((u) => u.id === assignedToUserId);

  const handleClose = useCallback(() => {
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate('');
    setAssignedToUserId(null);
    setUserSearch('');
    setShowUserPicker(false);
    setError('');
    onClose();
  }, [onClose]);

  const doSubmit = async () => {
    if (!title.trim()) {
      hapticFeedback('error');
      setError('Введите название задачи');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          description,
          priority,
          status: 'pending',
          due_date: dueDate || null,
          assigned_to_user_id: assignedToUserId,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        hapticFeedback('error');
        setError('Сессия истекла. Пожалуйста, попробуйте снова.');
        setIsSubmitting(false);
        return;
      }

      if (!response.ok || !data.success) {
        hapticFeedback('error');
        const msg = data.detail
          ? `${data.error}: ${data.detail}`
          : data.error || 'Не удалось создать задачу';
        setError(msg);
        return;
      }

      hapticFeedback('success');
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueDate('');
      setAssignedToUserId(null);
      setUserSearch('');
      setShowUserPicker(false);
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Create task error:', err);
      hapticFeedback('error');
      setError('Ошибка сети');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    submitRef.current = doSubmit;
  });

  useEffect(() => {
    if (!isOpen) {
      hideMainButton();
      hideSecondaryButton();
      return;
    }
    showSecondaryButton('Отмена', handleClose);
    showMainButton('Создать', () => submitRef.current());
    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
  }, [isOpen, handleClose]);

  useEffect(() => {
    setMainButtonProgress(isSubmitting);
  }, [isSubmitting]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSubmit();
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm animate-fade-in" onClick={handleClose} />

      <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-lg mx-auto max-h-[90vh] overflow-y-auto rounded-3xl">
        <div className="bg-[#1c1c1e] border border-gray-700/50 p-6 rounded-3xl animate-scale-in">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#d7d7d7]">Новая задача</h2>
            <button
              onClick={handleClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Название</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: Подготовить отчёт"
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors"
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Описание</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Детали задачи..."
                rows={3}
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors resize-none"
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Приоритет</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    value: 'low',
                    label: 'Низкий',
                    color: 'bg-gray-500/20 border-gray-500/30 text-gray-300',
                  },
                  {
                    value: 'medium',
                    label: 'Средний',
                    color: 'bg-orange-500/20 border-orange-500/30 text-orange-400',
                  },
                  {
                    value: 'high',
                    label: 'Высокий',
                    color: 'bg-red-500/20 border-red-500/30 text-red-400',
                  },
                ].map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value as 'low' | 'medium' | 'high')}
                    className={`py-2.5 rounded-xl border text-sm font-medium transition-all ${
                      priority === p.value
                        ? p.color
                        : 'bg-white/5 border-gray-600/30 text-gray-400 hover:bg-white/10'
                    }`}
                    disabled={isSubmitting}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {isAdmin() && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-1.5">
                  <UserCheck size={15} className="text-blue-400" />
                  Назначить пользователю
                </label>
                <button
                  type="button"
                  onClick={() => setShowUserPicker(!showUserPicker)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-sm transition-colors focus:outline-none focus:border-blue-500/50"
                >
                  {selectedUser ? (
                    <span className="text-[#d7d7d7]">
                      {selectedUser.name} {selectedUser.family_name}
                    </span>
                  ) : (
                    <span className="text-gray-500">Не назначено</span>
                  )}
                  <ChevronDown
                    size={16}
                    className={`text-gray-400 transition-transform ${showUserPicker ? 'rotate-180' : ''}`}
                  />
                </button>

                {showUserPicker && (
                  <div className="mt-1 bg-[#2c2c2e] border border-gray-600/50 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700/50">
                      <Search size={14} className="text-gray-500 flex-shrink-0" />
                      <input
                        autoFocus
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Поиск..."
                        className="flex-1 bg-transparent text-sm text-[#d7d7d7] placeholder-gray-500 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignedToUserId(null);
                        setShowUserPicker(false);
                        setUserSearch('');
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-gray-400 hover:bg-white/5 border-b border-gray-700/50"
                    >
                      — Не назначено
                    </button>
                    <div className="max-h-44 overflow-y-auto">
                      {filteredUsers.length === 0 ? (
                        <p className="text-center text-xs text-gray-500 py-4">
                          Пользователи не найдены
                        </p>
                      ) : (
                        filteredUsers.map((u) => (
                          <button
                            type="button"
                            key={u.id}
                            onClick={() => {
                              setAssignedToUserId(u.id);
                              setShowUserPicker(false);
                              setUserSearch('');
                            }}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors ${
                              assignedToUserId === u.id
                                ? 'bg-blue-600/10 text-blue-300'
                                : 'text-[#d7d7d7]'
                            }`}
                          >
                            <div className="w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center text-xs text-blue-400 font-semibold flex-shrink-0">
                              {(u.name?.[0] || '?').toUpperCase()}
                            </div>
                            <div className="min-w-0 text-left">
                              <p className="font-medium truncate">
                                {u.name} {u.family_name}
                              </p>
                              <p className="text-xs text-gray-500">{u.role}</p>
                            </div>
                            {assignedToUserId === u.id && (
                              <div className="ml-auto w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-[9px]">✓</span>
                              </div>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Срок выполнения (необязательно)
              </label>
              <div className="relative">
                <Calendar
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {error && <p className="text-sm text-red-400 break-words">{error}</p>}

            {isDesktopApp() && (
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={handleClose} className="flex-1 py-3 rounded-xl bg-white/10 text-[#d7d7d7] text-sm font-medium">Отмена</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50">{isSubmitting ? 'Создание...' : 'Создать'}</button>
              </div>
            )}
          </form>
        </div>
      </div>
    </>
  );
}
