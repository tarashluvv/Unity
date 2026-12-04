'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { X, Calendar, MapPin, Users, Image, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { hapticFeedback, hapticSelection } from '@/lib/telegram-auth';
import { toast } from 'sonner';

const EVENT_TYPES = ['Идеологическое', 'Развлекательное', 'Спортивное', 'Встреча со Спикером'];

interface Props { onClose: () => void; onSuccess: () => void; }
interface City { id: number; name: string; region_id: number; }

export default function CreateEventModal({ onClose, onSuccess }: Props) {
  const { token } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [cityId, setCityId] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [selectedActivistIds, setSelectedActivistIds] = useState<number[]>([]);
  const [activistSearch, setActivistSearch] = useState('');
  const [showActivists, setShowActivists] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cities, setCities] = useState<City[]>([]);

  useEffect(() => {
    if (!token) return;
    fetch('/api/cities', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : { cities: [] })
      .then((d) => setCities((d.cities || []).sort((a: City, b: City) => a.name.localeCompare(b.name, 'ru'))))
      .catch(() => null);
  }, [token]);

  const { data: activists = [] } = useQuery({
    queryKey: ['activists-picker', activistSearch, cityId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (activistSearch) params.set('search', activistSearch);
      if (cityId) params.set('city_id', cityId);
      const res = await fetch(`/api/activists?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return [];
      const d = await res.json();
      return d.activists || [];
    },
    enabled: !!token,
  });

  const toggleActivist = (id: number) => {
    hapticSelection();
    setSelectedActivistIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
      if (res.ok) {
        const d = await res.json();
        setPhotoUrl(d.url || d.file_url || d.photo_url || '');
        toast.success('Фото загружено');
      } else {
        // fallback: local object URL for preview; server upload endpoint may differ
        setPhotoUrl(URL.createObjectURL(file));
        toast.message('Фото добавлено локально, проверьте загрузку на сервер');
      }
    } catch {
      setPhotoUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) { toast.error('Введите название'); return; }
    if (!eventType) { toast.error('Выберите вид мероприятия'); return; }
    if (!eventDate) { toast.error('Выберите дату проведения'); return; }
    setSubmitting(true);
    hapticFeedback('medium');
    try {
      const city = cities.find((c) => String(c.id) === cityId);
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          event_type: eventType,
          event_date: eventDate,
          photo_url: photoUrl || null,
          city_id: cityId ? Number(cityId) : null,
          region_id: city?.region_id ?? null,
        }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || 'Ошибка'); }
      const data = await res.json();
      const eventId = data.event?.id;
      if (eventId && selectedActivistIds.length > 0) {
        await fetch(`/api/events/${eventId}/participants`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ activist_ids: selectedActivistIds }),
        });
      }
      hapticFeedback('success');
      toast.success('Мероприятие создано');
      onSuccess();
    } catch (err: any) {
      toast.error(err.message || 'Ошибка создания мероприятия');
      hapticFeedback('error');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = (activists as any[]).filter((a) => !activistSearch || String(a.full_name || `${a.last_name||''} ${a.first_name||''}`).toLowerCase().includes(activistSearch.toLowerCase()));

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-lg mx-auto max-h-[90vh] overflow-y-auto rounded-3xl">
        <div className="bg-[#1c1c1e] border border-gray-700/50 p-6 rounded-3xl animate-scale-in">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#d7d7d7]">Новое мероприятие</h2>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"><X size={16} /></button>
          </div>

          <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-400 mb-1 block">Название *</label>
          <input className="w-full bg-white/8 border border-gray-700/50 rounded-2xl px-4 py-3 text-[#d7d7d7] outline-none text-sm" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название мероприятия" />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-2 block">Вид мероприятия *</label>
          <div className="grid grid-cols-2 gap-2">
            {EVENT_TYPES.map((t) => (
              <button key={t} onClick={() => { hapticSelection(); setEventType(t); }} className={`px-3 py-2.5 rounded-2xl border text-sm ${eventType === t ? 'border-blue-500 bg-blue-500/15 text-blue-300' : 'border-gray-700/50 bg-white/5 text-gray-300'}`}>{t}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">Дата проведения *</label>
          <input type="datetime-local" className="w-full bg-white/8 border border-gray-700/50 rounded-2xl px-4 py-3 text-[#d7d7d7] outline-none text-sm" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">Город</label>
          <select className="w-full bg-white/8 border border-gray-700/50 rounded-2xl px-4 py-3 text-[#d7d7d7] outline-none text-sm" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            <option value="">Выберите город</option>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">Описание</label>
          <textarea className="w-full bg-white/8 border border-gray-700/50 rounded-2xl px-4 py-3 text-[#d7d7d7] outline-none text-sm resize-none" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Описание мероприятия" />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 flex items-center gap-1.5"><Image size={12} /> Фото</label>
          {photoUrl ? (
            <div className="relative rounded-2xl overflow-hidden"><img src={photoUrl} alt="Event" className="w-full h-40 object-cover rounded-2xl" /><button onClick={() => setPhotoUrl('')} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 flex items-center justify-center"><X size={14} className="text-white" /></button></div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-2 h-28 border-2 border-dashed border-gray-700/60 rounded-2xl cursor-pointer">
              <Image size={24} className="text-gray-600" /><span className="text-xs text-gray-500">Загрузить фото</span>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          )}
        </div>
        <div>
          <button onClick={() => { hapticSelection(); setShowActivists(!showActivists); }} className="w-full flex items-center justify-between px-4 py-3 bg-white/5 border border-gray-700/50 rounded-2xl">
            <div className="flex items-center gap-2"><Users size={16} className="text-purple-400" /><span className="text-sm text-[#d7d7d7]">Участники</span>{selectedActivistIds.length > 0 && <span className="px-2 py-0.5 bg-blue-600 rounded-full text-xs text-white">{selectedActivistIds.length}</span>}</div>
            {showActivists ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
          </button>
          {showActivists && (
            <div className="mt-2 border border-gray-700/50 rounded-2xl overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700/50"><Search size={14} className="text-gray-500" /><input className="flex-1 bg-transparent text-sm text-[#d7d7d7] outline-none" placeholder="Поиск активиста..." value={activistSearch} onChange={(e) => setActivistSearch(e.target.value)} /></div>
              <div className="max-h-48 overflow-y-auto">
                {filtered.map((a: any) => {
                  const selected = selectedActivistIds.includes(a.id);
                  const name = a.full_name || `${a.last_name || ''} ${a.first_name || ''}`.trim();
                  return (
                    <button key={a.id} onClick={() => toggleActivist(a.id)} className={`w-full flex items-center gap-3 px-4 py-2.5 text-left border-b border-gray-800/50 last:border-0 ${selected ? 'bg-blue-500/10' : ''}`}>
                      <div className={`w-5 h-5 rounded-full border-2 ${selected ? 'border-blue-500 bg-blue-500' : 'border-gray-600'}`} />
                      <div className="flex-1 min-w-0"><p className="text-sm text-[#d7d7d7] truncate">{name}</p>{a.city_name && <p className="text-xs text-gray-500">{a.city_name}</p>}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose} className="flex-1 py-3 rounded-xl bg-white/10 text-[#d7d7d7] text-sm font-medium">Отмена</button>
              <button type="button" onClick={handleSubmit} disabled={submitting} className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50">{submitting ? '...' : 'Создать'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
