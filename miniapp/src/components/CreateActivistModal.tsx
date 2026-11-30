'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { hapticFeedback, hapticSelection } from '@/lib/telegram-auth';
import { X, User, Phone, Calendar, MapPin, Briefcase, FolderKanban, Send } from 'lucide-react';
import { toast } from 'sonner';

interface City { id: number; name: string; region_id: number; }
interface Props { onClose: () => void; onSuccess: () => void; }

const overlay: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' };
const sheet: React.CSSProperties = { width: '100%', maxWidth: 560, maxHeight: '92vh', background: '#1C1C1E', borderRadius: '28px 28px 0 0', display: 'flex', flexDirection: 'column', overflow: 'hidden' };
const input: React.CSSProperties = { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, color: '#d7d7d7', padding: '13px 14px', width: '100%', outline: 'none', fontSize: 15, boxSizing: 'border-box' };
const label: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'rgba(215,215,215,0.5)', marginBottom: 6, display: 'block' };
const section: React.CSSProperties = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 };

export default function CreateActivistModal({ onClose, onSuccess }: Props) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [cities, setCities] = useState<City[]>([]);
  const [form, setForm] = useState({
    last_name: '', first_name: '', telegram: '', phone: '', city_id: '', birth_date: '', role_title: '', project: '',
  });

  useEffect(() => {
    if (!token) return;
    fetch('/api/cities', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : { cities: [] })
      .then((d) => setCities((d.cities || []).sort((a: City, b: City) => a.name.localeCompare(b.name, 'ru'))))
      .catch(() => null);
  }, [token]);

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!form.last_name.trim() && !form.first_name.trim()) { toast.error('Введите фамилию или имя'); hapticFeedback('error'); return; }
    if (!form.city_id) { toast.error('Выберите город'); hapticFeedback('error'); return; }
    setLoading(true);
    hapticFeedback('medium');
    try {
      const city = cities.find((c) => String(c.id) === form.city_id);
      const res = await fetch('/api/activists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          last_name: form.last_name.trim(),
          first_name: form.first_name.trim(),
          telegram: form.telegram.trim() || null,
          phone: form.phone.trim() || null,
          city_id: Number(form.city_id),
          region_id: city?.region_id ?? null,
          birth_date: form.birth_date || null,
          role_title: form.role_title.trim() || null,
          project: form.project.trim() || null,
        }),
      });
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Ошибка создания'); }
      hapticFeedback('success'); toast.success('Активист добавлен'); onSuccess();
    } catch (e: any) { toast.error(e.message || 'Ошибка'); hapticFeedback('error'); }
    finally { setLoading(false); }
  };

  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#d7d7d7' }}>Новый активист</span>
          <button onClick={() => { hapticSelection(); onClose(); }} style={{ width: 34, height: 34, borderRadius: 17, background: 'rgba(255,255,255,0.1)', border: 'none', color: '#d7d7d7' }}><X size={18} /></button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={section}>
            <div><span style={label}>Фамилия *</span><input style={input} value={form.last_name} onChange={(e) => set('last_name', e.target.value)} placeholder="Фамилия" /></div>
            <div><span style={label}>Имя *</span><input style={input} value={form.first_name} onChange={(e) => set('first_name', e.target.value)} placeholder="Имя" /></div>
            <div><span style={label}>Telegram</span><input style={input} value={form.telegram} onChange={(e) => set('telegram', e.target.value)} placeholder="@username" /></div>
            <div><span style={label}>Номер телефона</span><input style={input} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+7..." /></div>
            <div><span style={label}>Город *</span>
              <select style={input} value={form.city_id} onChange={(e) => set('city_id', e.target.value)}>
                <option value="">Выберите город</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div><span style={label}>Дата рождения</span><input style={input} type="date" value={form.birth_date} onChange={(e) => set('birth_date', e.target.value)} /></div>
            <div><span style={label}>Роль</span><input style={input} value={form.role_title} onChange={(e) => set('role_title', e.target.value)} placeholder="Роль активиста" /></div>
            <div><span style={label}>Проект</span><input style={input} value={form.project} onChange={(e) => set('project', e.target.value)} placeholder="Проект" /></div>
          </div>
        </div>
        <div style={{ padding: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <button onClick={submit} disabled={loading} style={{ width: '100%', padding: 15, borderRadius: 18, border: 'none', background: loading ? 'rgba(59,130,246,0.4)' : '#3b82f6', color: 'white', fontSize: 16, fontWeight: 600 }}>
            {loading ? 'Сохранение...' : 'Добавить активиста'}
          </button>
        </div>
      </div>
    </div>
  );
}
