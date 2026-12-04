'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Filter, Download } from 'lucide-react';
import Papa from 'papaparse';
import { hapticFeedback, downloadFile as tgDownloadFile } from '@/lib/telegram-auth';

function ClientTimestamp({ timestamp }: { timestamp: string }) {
  const [formatted, setFormatted] = useState('');
  useEffect(() => {
    if (timestamp) {
      try {
        setFormatted(
          new Date(timestamp).toLocaleString('ru-RU', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      } catch {
        setFormatted(timestamp);
      }
    }
  }, [timestamp]);
  return <span>{formatted || timestamp}</span>;
}

function getActionColor(action: string) {
  switch (action) {
    case 'upload':
      return 'bg-green-500/20 text-green-300 border-green-500/30';
    case 'delete':
      return 'bg-red-500/20 text-red-300 border-red-500/30';
    case 'edit':
      return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    case 'create':
      return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    default:
      return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
  }
}

function actionLabel(action: string) {
  const map: Record<string, string> = {
    upload: 'Р—Р°РіСЂСѓР·РєР°',
    delete: 'РЈРґР°Р»РµРЅРёРµ',
    edit: 'Р РµРґР°РєС‚РёСЂРѕРІР°РЅРёРµ',
    create: 'РЎРѕР·РґР°РЅРёРµ',
    login: 'Р’С…РѕРґ',
    view: 'РџСЂРѕСЃРјРѕС‚СЂ',
  };
  return map[action] || action;
}

export default function AdminActivityPage() {
  const [filterUserId, setFilterUserId] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [queryParams, setQueryParams] = useState('');
  const [todayDate, setTodayDate] = useState('export');

  useEffect(() => {
    setTodayDate(new Date().toISOString().slice(0, 10));
  }, []);

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await fetch('/api/users');
      const d = await res.json();
      return d.users || [];
    },
  });

  const { data: logs = [], isLoading } = useQuery<any[]>({
    queryKey: ['activity-log', queryParams],
    queryFn: async () => {
      const res = await fetch(`/api/activity-log${queryParams ? '?' + queryParams : ''}`);
      const d = await res.json();
      return d.logs || [];
    },
  });

  const applyFilters = () => {
    const params = new URLSearchParams();
    if (filterUserId) params.append('userId', filterUserId);
    if (filterAction) params.append('entityType', filterAction);
    setQueryParams(params.toString());
  };

  const clearFilters = () => {
    setFilterUserId('');
    setFilterAction('');
    setQueryParams('');
  };

  const exportCSV = async () => {
    if (!logs.length) return;
    hapticFeedback('medium');

    const rows = logs.map((log) => ({
      Р”Р°С‚Р°: log.created_at,
      Р”РµР№СЃС‚РІРёРµ: log.action,
      РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ: log.user_name || log.telegram_id || '?',
      РўРёРї: log.entity_type,
      ID_РћР±СЉРµРєС‚Р°: log.entity_id,
      Р”РµС‚Р°Р»Рё: JSON.stringify(log.details || {}),
    }));

    const csv = Papa.unparse(rows);
    const fileName = `activity-log-${todayDate}.csv`;

    // Try Telegram native download
    const dataUrl = `data:text/csv;base64,${btoa(unescape(encodeURIComponent(csv)))}`;
    const accepted = await tgDownloadFile(dataUrl, fileName);
    if (accepted) {
      hapticFeedback('success');
      return;
    }

    // Fallback: browser anchor download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    hapticFeedback('success');
  };

  if (isLoading && logs.length === 0) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center pb-20">
        <div className="w-10 h-10 border-4 border-gray-600 border-t-blue-400 rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E]/80 backdrop-blur-md border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <div className="flex items-center">
          <div className="flex-1" />
          <h1 className="flex-1 text-xl font-semibold text-center text-[#d7d7d7]">РђРєС‚РёРІРЅРѕСЃС‚СЊ</h1>
          <div className="flex-1 flex justify-end gap-2">
            <button
              onClick={exportCSV}
              disabled={logs.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border bg-white/10 border-gray-600/40 text-gray-300 disabled:opacity-40"
            >
              <Download size={14} /> CSV
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-colors ${showFilters ? 'bg-blue-600/20 border-blue-500/50 text-blue-400' : 'bg-white/10 border-gray-600/40 text-gray-300'}`}
            >
              <Filter size={14} /> Р¤РёР»СЊС‚СЂС‹
            </button>
          </div>
        </div>
      </div>

      <div
        className="px-4 space-y-3"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        {showFilters && (
          <div className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-3xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ</label>
                <select
                  value={filterUserId}
                  onChange={(e) => setFilterUserId(e.target.value)}
                  className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-sm text-[#d7d7d7] outline-none"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Р’СЃРµ
                  </option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="bg-[#2c2c2e]">
                      {u.name || `ID ${u.telegram_id}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">РўРёРї РѕР±СЉРµРєС‚Р°</label>
                <select
                  value={filterAction}
                  onChange={(e) => setFilterAction(e.target.value)}
                  className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-sm text-[#d7d7d7] outline-none"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Р’СЃРµ
                  </option>
                  <option value="file" className="bg-[#2c2c2e]">
                    Р¤Р°Р№Р»
                  </option>
                  <option value="campaign" className="bg-[#2c2c2e]">
                    РљР°РјРїР°РЅРёСЏ
                  </option>
                  <option value="category" className="bg-[#2c2c2e]">
                    РљР°С‚РµРіРѕСЂРёСЏ
                  </option>
                  <option value="region" className="bg-[#2c2c2e]">
                    Р РµРіРёРѕРЅ
                  </option>
                  <option value="city" className="bg-[#2c2c2e]">
                    Р“РѕСЂРѕРґ
                  </option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={applyFilters}
                className="flex-1 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium"
              >
                РџСЂРёРјРµРЅРёС‚СЊ
              </button>
              <button
                onClick={clearFilters}
                className="flex-1 py-2 rounded-xl bg-white/5 border border-gray-600/40 text-gray-300 text-sm"
              >
                РЎР±СЂРѕСЃРёС‚СЊ
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border flex-shrink-0 ${getActionColor(log.action)}`}
                >
                  {actionLabel(log.action)}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#d7d7d7]">
                    {log.user_name || `РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ ${log.telegram_id || '?'}`}
                    <span className="text-gray-500 font-normal"> В· {log.entity_type}</span>
                  </p>
                  {log.details && (
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {JSON.stringify(log.details)}
                    </p>
                  )}
                  <p className="text-xs text-gray-600 mt-1">
                    <ClientTimestamp timestamp={log.created_at} />
                  </p>
                </div>
              </div>
            </div>
          ))}

          {logs.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Activity size={40} className="text-gray-600" />
              <p className="text-gray-400 text-sm">РђРєС‚РёРІРЅРѕСЃС‚Рё РїРѕРєР° РЅРµС‚</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

