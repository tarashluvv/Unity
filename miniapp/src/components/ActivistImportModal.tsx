'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { X, Upload, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

type PreviewRow = any;
type Decision = { action: 'skip' | 'update' | 'create'; targetId?: number };

export default function ActivistImportModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { token } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const runPreview = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mode', 'preview');
      const res = await fetch('/api/activists/import', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Ошибка импорта (${res.status})`);
      setPreview(d.rows || []);
      const init: Record<string, Decision> = {};
      for (const r of d.rows || []) {
        if (r.conflict) init[String(r.rowNumber)] = { action: 'skip', targetId: r.matches?.[0]?.id };
      }
      setDecisions(init);
    } catch (e: any) { toast.error(e.message || 'Ошибка'); }
    finally { setLoading(false); }
  };

  const confirm = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mode', 'confirm');
      fd.append('decisions', JSON.stringify(decisions));
      const res = await fetch('/api/activists/import', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Ошибка импорта (${res.status})`);
      const errCount = Array.isArray(d.errors) ? d.errors.length : 0;
      if (errCount) toast.warning(`Импорт: создано ${d.created}, обновлено ${d.updated}, пропущено ${d.skipped}, ошибок ${errCount}. ${d.errors[0]?.error || ''}`);
      else toast.success(`Импорт: создано ${d.created}, обновлено ${d.updated}, пропущено ${d.skipped}`);
      onSuccess();
    } catch (e: any) { toast.error(e.message || 'Ошибка'); }
    finally { setLoading(false); }
  };

  const setDecision = (rowNumber: number, patch: Partial<Decision>) => {
    setDecisions((p) => {
      const key = String(rowNumber);
      const prev = p[key] || { action: 'skip' as const };
      return { ...p, [key]: { ...prev, ...patch } };
    });
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 flex items-end justify-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#1C1C1E] rounded-t-3xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold text-[#d7d7d7]">Импорт активистов (XLSX)</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center"><X size={16} /></button>
        </div>
        <div className="p-4 overflow-auto flex-1 space-y-4">
          <div className="flex gap-2 items-center">
            <input type="file" accept=".xlsx,.xls" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm text-gray-300" />
            <button onClick={runPreview} disabled={!file || loading} className="px-4 py-2 rounded-xl bg-blue-600 text-white disabled:opacity-50">{loading ? '...' : 'Проверить'}</button>
            {preview && <button onClick={confirm} disabled={loading} className="px-4 py-2 rounded-xl bg-green-600 text-white disabled:opacity-50">Применить</button>}
          </div>
          {preview && (
            <div className="text-sm text-gray-300">Строк: {preview.length}, конфликтов: {preview.filter((r) => r.conflict).length}. Конфликты отмечены красным — выберите действие.</div>
          )}
          {preview && (
            <div className="overflow-auto border border-white/10 rounded-xl">
              <table className="min-w-full text-xs text-gray-200">
                <thead className="bg-white/5"><tr>
                  <th className="p-2 text-left">#</th><th className="p-2 text-left">Фамилия</th><th className="p-2 text-left">Имя</th><th className="p-2 text-left">Телефон</th><th className="p-2 text-left">Telegram</th><th className="p-2 text-left">Город</th><th className="p-2 text-left">Конфликт</th><th className="p-2 text-left">Действие</th>
                </tr></thead>
                <tbody>
                  {preview.map((r) => {
                    const d = decisions[String(r.rowNumber)] || { action: r.conflict ? 'skip' : 'create' };
                    return (
                      <tr key={r.rowNumber} className={r.conflict ? 'bg-red-500/15' : ''}>
                        <td className="p-2">{r.rowNumber}</td>
                        <td className="p-2">{r.last_name}</td>
                        <td className="p-2">{r.first_name}</td>
                        <td className="p-2">{r.phone}</td>
                        <td className="p-2">{r.telegram}</td>
                        <td className="p-2">{r.city || <span className="text-red-300">не найден</span>}</td>
                        <td className="p-2">{r.conflict ? <span className="inline-flex items-center gap-1 text-red-300"><AlertTriangle size={12}/> {r.matches?.map((m: any) => `#${m.id}(${m.matchBy})`).join(', ')}</span> : '—'}</td>
                        <td className="p-2">
                          {r.conflict ? (
                            <div className="flex gap-1">
                              <select className="bg-black/30 border border-white/10 rounded px-1 py-1" value={d.action} onChange={(e) => setDecision(r.rowNumber, { action: e.target.value as any })}>
                                <option value="skip">Пропустить</option>
                                <option value="update">Обновить</option>
                                <option value="create">Создать нового</option>
                              </select>
                              {d.action === 'update' && (
                                <select className="bg-black/30 border border-white/10 rounded px-1 py-1" value={d.targetId || ''} onChange={(e) => setDecision(r.rowNumber, { targetId: Number(e.target.value) })}>
                                  <option value="">ID</option>
                                  {r.matches?.map((m: any) => <option key={m.id} value={m.id}>#{m.id} {m.last_name} {m.first_name}</option>)}
                                </select>
                              )}
                            </div>
                          ) : <span className="text-green-300">Создать</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
