'use client';

import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  showMainButton,
  hideMainButton,
  setMainButtonProgress,
  showSecondaryButton,
  hideSecondaryButton,
  hapticFeedback,
} from '@/lib/telegram-auth';

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  token: string | null;
  /** Pre-fill and lock region/city/category when opened from a specific context */
  defaultCategoryId?: number;
  defaultRegionId?: number;
  defaultCityId?: number;
}

interface Region {
  id: number;
  name: string;
  category_id: number;
}
interface City {
  id: number;
  name: string;
  region_id: number;
}
interface Activist { id: number; first_name: string; last_name: string; full_name?: string; }

const STATUS_OPTIONS = [
  {
    value: 'Претендент',
    label: 'Претендент',
    color: 'bg-orange-500/20 border-orange-500/30 text-orange-400',
  },
  {
    value: 'Тимлидер',
    label: 'Тимлидер',
    color: 'bg-green-500/20 border-green-500/30 text-green-400',
  },
];

export default function CreateCampaignModal({
  isOpen,
  onClose,
  onSuccess,
  token,
  defaultCategoryId,
  defaultRegionId,
  defaultCityId,
}: CreateCampaignModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Претендент');
  const [teamLeaderId, setTeamLeaderId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Region / city cascade — only shown when not locked by defaults
  const [regions, setRegions] = useState<Region[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [activists, setActivists] = useState<Activist[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string>(
    defaultRegionId ? String(defaultRegionId) : ''
  );
  const [selectedCityId, setSelectedCityId] = useState<string>(
    defaultCityId ? String(defaultCityId) : ''
  );

  const locked = !!(defaultRegionId && defaultCityId);

  // Load regions for the category (only when not locked)
  useEffect(() => {
    if (!isOpen || !token || locked || !defaultCategoryId) return;
    fetch(`/api/regions?category_id=${defaultCategoryId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setRegions(d.regions || []))
      .catch(console.error);
  }, [isOpen, token, defaultCategoryId, locked]);

  // Load cities when a region is selected (only when not locked)
  useEffect(() => {
    if (!selectedRegionId || locked) return;
    fetch(`/api/cities?region_id=${selectedRegionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setCities(d.cities || []))
      .catch(console.error);
    setSelectedCityId('');
    setCities([]);
  }, [selectedRegionId, token, locked]);

  // Load activists for selected city (leader picker)
  useEffect(() => {
    const cityId = defaultCityId ? String(defaultCityId) : selectedCityId;
    if (!isOpen || !token || !cityId) { setActivists([]); return; }
    fetch(`/api/activists?city_id=${cityId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : { activists: [] })
      .then((d) => setActivists(d.activists || d.data || []))
      .catch(() => setActivists([]));
  }, [isOpen, token, selectedCityId, defaultCityId]);

  // Keep a stable ref so native button always calls latest state
  const submitRef = useRef<() => void>(() => {});

  const doSubmit = async () => {
    if (!title.trim()) {
      hapticFeedback('error');
      setError('Введите название ГК');
      return;
    }
    if (!teamLeaderId) {
      hapticFeedback('error');
      setError('Выберите лидера среди активистов');
      return;
    }

    const regionId = defaultRegionId || (selectedRegionId ? parseInt(selectedRegionId) : undefined);
    const cityId = defaultCityId || (selectedCityId ? parseInt(selectedCityId) : undefined);
    const leader = activists.find((a) => String(a.id) === String(teamLeaderId));
    const teamLeaderName = leader ? (leader.full_name || `${leader.last_name || ''} ${leader.first_name || ''}`.trim()) : '';

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          status,
          team_leader_name: teamLeaderName || null,
          team_leader_activist_id: Number(teamLeaderId),
          category_id: defaultCategoryId || null,
          region_id: regionId || null,
          city_id: cityId || null,
        }),
      });

      const data = await response.json();

      if (data.success) {
        hapticFeedback('success');
        setTitle('');
        setDescription('');
        setStatus('Претендент');
        setTeamLeaderId('');
        setSelectedRegionId(defaultRegionId ? String(defaultRegionId) : '');
        setSelectedCityId(defaultCityId ? String(defaultCityId) : '');
        onSuccess();
        onClose();
      } else {
        hapticFeedback('error');
        setError(data.error || 'Не удалось создать кампанию');
      }
    } catch (err) {
      console.error('Create campaign error:', err);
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
    showSecondaryButton('Отмена', onClose);
    showMainButton('Создать', () => submitRef.current());
    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    setMainButtonProgress(isSubmitting);
  }, [isSubmitting]);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm" onClick={onClose} />

      <div className="fixed inset-x-4 top-[4%] bottom-[4%] z-50 max-w-lg mx-auto overflow-y-auto">
        <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#d7d7d7]">Новая ГК</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400 hover:text-gray-200 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              doSubmit();
            }}
            className="space-y-4"
          >
            {/* Region — only show when not locked */}
            {!locked && regions.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Регион <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedRegionId}
                  onChange={(e) => setSelectedRegionId(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Выберите регион
                  </option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#2c2c2e]">
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* City — only show when not locked and a region is selected */}
            {!locked && selectedRegionId && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Город <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedCityId}
                  onChange={(e) => setSelectedCityId(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Выберите город
                  </option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#2c2c2e]">
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Название ГК <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название ГК"
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors"
                disabled={isSubmitting}
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Описание</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Детали кампании..."
                rows={3}
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors resize-none"
                disabled={isSubmitting}
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Статус</label>
              <div className="grid grid-cols-2 gap-2">
                {STATUS_OPTIONS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setStatus(s.value)}
                    disabled={isSubmitting}
                    className={`py-2.5 rounded-xl border text-sm font-medium transition-all ${
                      status === s.value
                        ? s.color
                        : 'bg-white/5 border-gray-600/30 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Лидер среди активистов */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Лидер (активист) <span className="text-red-400">*</span>
              </label>
              <select
                value={teamLeaderId}
                onChange={(e) => setTeamLeaderId(e.target.value)}
                disabled={isSubmitting}
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
              >
                <option value="" className="bg-[#2c2c2e]">Выберите активиста</option>
                {activists.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#2c2c2e]">
                    {a.full_name || `${a.last_name || ''} ${a.first_name || ''}`.trim()}
                  </option>
                ))}
              </select>
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            {/* Visible create button — always present as fallback for non-Telegram environments */}
            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={!title.trim() || isSubmitting}
                className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-50 transition-all"
              >
                {isSubmitting ? 'Создание...' : 'Создать'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl bg-white/5 border border-gray-600/40 text-gray-300 text-sm"
              >
                Отмена
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
