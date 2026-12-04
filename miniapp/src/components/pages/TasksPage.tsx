'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Circle, CheckCircle2, UserCheck, User } from 'lucide-react';
import {
  hapticSelection,
  hapticFeedback,
  showMainButton,
  hideMainButton,
} from '@/lib/telegram-auth';
import CreateTaskModal from '@/components/CreateTaskModal';

interface Task {
  id: number;
  user_id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  due_date?: string;
  created_at: string;
  assigned_to_user_id?: number | null;
  assigned_by_user_id?: number | null;
  assigned_to_name?: string | null;
  assigned_to_family_name?: string | null;
  assigned_by_name?: string | null;
  assigned_by_family_name?: string | null;
}

type TabKey = 'all' | 'mine' | 'assigned';

export default function TasksPage() {
  const { token, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>(isAdmin() ? 'all' : 'mine');
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  // в”Ђв”Ђ Telegram MainButton в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  // Re-run whenever createTaskOpen flips to false so the button is restored
  // after CreateTaskModal calls hideMainButton() on close.
  useEffect(() => {
    if (createTaskOpen) return; // modal owns the button while open
    showMainButton('РЎРѕР·РґР°С‚СЊ Р·Р°РґР°С‡Сѓ', () => setCreateTaskOpen(true));
    return () => hideMainButton();
  }, [createTaskOpen]);
  // в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.tasks || [];
    },
    enabled: !!token,
  });

  // Current user id from token (decoded on client via jwt parsing workaround вЂ” just use user_id check)
  // We detect "assigned to me" by checking assigned_to_user_id match with tasks where user_id !== task.user_id
  // Since we don't expose currentUserId on client directly, we use a heuristic:
  // "Assigned to me" = tasks that have an assigned_to_user_id set AND I didn't create them
  // We rely on the API filtering вЂ” for regular users, any task with assigned_to_user_id where they are the assignee
  const assignedToMeTasks = tasks.filter(
    (t) => t.assigned_to_user_id != null && t.assigned_by_user_id != null
  );
  const allTasks = tasks;

  const visibleTasks: Task[] = (() => {
    if (tab === 'all') return allTasks;
    if (tab === 'assigned') return assignedToMeTasks;
    return allTasks; // 'mine' вЂ” show everything for the user (API already filters)
  })();

  const toggleMutation = useMutation({
    mutationFn: async ({ taskId, currentStatus }: { taskId: number; currentStatus: string }) => {
      const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { taskId, newStatus };
    },
    onMutate: async ({ taskId, currentStatus }) => {
      hapticSelection(); // immediate tactile feedback on tap
      const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prev = queryClient.getQueryData<Task[]>(['tasks']);
      queryClient.setQueryData<Task[]>(
        ['tasks'],
        (old) => old?.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)) ?? []
      );
      return { prev, newStatus };
    },
    onSuccess: (_data, _vars, ctx) => {
      // Stronger haptic when completing a task vs un-completing
      if (ctx?.newStatus === 'completed') {
        hapticFeedback('success');
      } else {
        hapticFeedback('light');
      }
    },
    onError: (_err, _vars, ctx) => {
      hapticFeedback('error');
      if (ctx?.prev) queryClient.setQueryData(['tasks'], ctx.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'medium':
        return 'text-orange-400 bg-orange-500/10 border-orange-500/30';
      default:
        return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'Р’С‹СЃРѕРєРёР№';
      case 'medium':
        return 'РЎСЂРµРґРЅРёР№';
      case 'low':
        return 'РќРёР·РєРёР№';
      default:
        return priority;
    }
  };

  const tabs: { key: TabKey; label: string; count: number }[] = isAdmin()
    ? [
        { key: 'all', label: 'Р’СЃРµ', count: allTasks.length },
        { key: 'assigned', label: 'РќР°Р·РЅР°С‡РµРЅРЅС‹Рµ', count: assignedToMeTasks.length },
      ]
    : [
        { key: 'mine', label: 'РњРѕРё Р·Р°РґР°С‡Рё', count: allTasks.length },
        { key: 'assigned', label: 'РќР°Р·РЅР°С‡РµРЅС‹ РјРЅРµ', count: assignedToMeTasks.length },
      ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2c2c2e] pb-20">
      {/* Header */}
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-0"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}
      >
        <h1 className="text-2xl text-center font-semibold text-[#d7d7d7] tracking-tight mb-3">
          Р—Р°РґР°С‡Рё
        </h1>

        {/* Tabs */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 mb-0">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === t.key ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {t.label}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  tab === t.key ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-400'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="px-4 py-6 space-y-3"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 96px)' }}
      >
        {visibleTasks.map((task) => {
          const hasAssignee = !!task.assigned_to_user_id;
          const hasAssigner = !!task.assigned_by_user_id;
          return (
            <div
              key={task.id}
              className="backdrop-blur-md bg-white/30 border-t border-b border-gray-300/50 rounded-3xl p-4 transition-colors"
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() =>
                    toggleMutation.mutate({ taskId: task.id, currentStatus: task.status })
                  }
                  className="mt-0.5 flex-shrink-0"
                >
                  {task.status === 'completed' ? (
                    <CheckCircle2 size={24} className="text-green-400" strokeWidth={2} />
                  ) : (
                    <Circle size={24} className="text-gray-300" strokeWidth={2} />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <h3
                    className={`text-base font-semibold mb-1 ${
                      task.status === 'completed' ? 'text-green-400 line-through' : 'text-[#d7d7d7]'
                    }`}
                  >
                    {task.title}
                  </h3>
                  {task.description ? (
                    <p className="text-sm text-[#d7d7d7]/70 mb-2">{task.description}</p>
                  ) : null}

                  {/* Assignment badges */}
                  {hasAssignee && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <UserCheck size={13} className="text-blue-400 flex-shrink-0" />
                      <span className="text-xs text-blue-300">
                        РќР°Р·РЅР°С‡РµРЅРѕ: {task.assigned_to_name} {task.assigned_to_family_name}
                      </span>
                    </div>
                  )}
                  {hasAssigner && !hasAssignee && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <User size={13} className="text-purple-400 flex-shrink-0" />
                      <span className="text-xs text-purple-300">
                        РћС‚: {task.assigned_by_name} {task.assigned_by_family_name}
                      </span>
                    </div>
                  )}
                  {hasAssigner && hasAssignee && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <User size={13} className="text-purple-400 flex-shrink-0" />
                      <span className="text-xs text-purple-300">
                        РќР°Р·РЅР°С‡РёР»: {task.assigned_by_name} {task.assigned_by_family_name}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}
                    >
                      {getPriorityLabel(task.priority)}
                    </span>
                    {task.status === 'in_progress' && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border text-blue-400 bg-blue-500/10 border-blue-500/30">
                        Р’ СЂР°Р±РѕС‚Рµ
                      </span>
                    )}
                    {task.due_date && (
                      <span className="text-xs text-gray-400">
                        РґРѕ {String(task.due_date).slice(0, 10)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {visibleTasks.length === 0 && (
          <div className="text-center py-12">
            <CheckCircle2 className="mx-auto text-gray-600 mb-3" size={40} />
            <p className="text-gray-500">РќРµС‚ Р·Р°РґР°С‡</p>
          </div>
        )}
      </div>

      <CreateTaskModal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['tasks'] })}
        token={token}
      />
    </div>
  );
}

