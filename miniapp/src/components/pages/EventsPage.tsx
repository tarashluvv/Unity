'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  MapPin,
  Users,
  Search,
  Trash2,
  ChevronRight,
  Plus,
  Download,
} from 'lucide-react';
import {
  hapticFeedback,
  hapticSelection,
  showMainButton,
  hideMainButton,
} from '@/lib/telegram-auth';
import CreateEventModal from '@/components/CreateEventModal';
import { toast } from 'sonner';

interface Event {
  id: number;
  title: string;
  description?: string | null;
  event_type: string;
  event_date?: string | null;
  location?: string | null;
  photo_url?: string | null;
  status: string;
  created_by?: number | null;
  region_id?: number | null;
  city_id?: number | null;
  created_at: string;
  updated_at: string;
  created_by_name?: string | null;
  created_by_family_name?: string | null;
  region_name?: string | null;
  city_name?: string | null;
}

const EVENT_TYPE_META: Record<string, { emoji: string; color: string }> = {
  'РРґРµРѕР»РѕРіРёС‡РµСЃРєРѕРµ': { emoji: 'рџ§­', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
  'Р Р°Р·РІР»РµРєР°С‚РµР»СЊРЅРѕРµ': { emoji: 'рџЋ‰', color: 'text-pink-400 bg-pink-500/10 border-pink-500/30' },
  'РЎРїРѕСЂС‚РёРІРЅРѕРµ': { emoji: 'рџЏ…', color: 'text-green-400 bg-green-500/10 border-green-500/30' },
  'Р’СЃС‚СЂРµС‡Р° СЃРѕ РЎРїРёРєРµСЂРѕРј': { emoji: 'рџЋ¤', color: 'text-blue-400 bg-blue-500/10 border-blue-500/30' },
};

const glassStyle = {
  background: 'rgba(180, 180, 185, 0.55)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
  borderTop: '1px solid rgba(255,255,255,0.38)',
  borderBottom: '1px solid rgba(255,255,255,0.38)',
};

const cardStyle = {
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  background: 'rgba(255,255,255,0.08)',
  borderTop: '1px solid rgba(255,255,255,0.15)',
  borderBottom: '1px solid rgba(255,255,255,0.08)',
};

const RU_MONTHS = ['СЏРЅРІР°СЂСЏ','С„РµРІСЂР°Р»СЏ','РјР°СЂС‚Р°','Р°РїСЂРµР»СЏ','РјР°СЏ','РёСЋРЅСЏ','РёСЋР»СЏ','Р°РІРіСѓСЃС‚Р°','СЃРµРЅС‚СЏР±СЂСЏ','РѕРєС‚СЏР±СЂСЏ','РЅРѕСЏР±СЂСЏ','РґРµРєР°Р±СЂСЏ'];

function formatEventDate(dateStr: string): string {
  // Parse without calling new Date() to avoid hydration mismatch
  const [datePart, timePart] = dateStr.split('T');
  const [year, month, day] = datePart.split('-');
  const time = timePart ? timePart.substring(0, 5) : '';
  return `${parseInt(day)} ${RU_MONTHS[parseInt(month) - 1]} ${year}${time ? ', ' + time : ''}`;
}

type TypeFilter = 'all' | 'РРґРµРѕР»РѕРіРёС‡РµСЃРєРѕРµ' | 'Р Р°Р·РІР»РµРєР°С‚РµР»СЊРЅРѕРµ' | 'РЎРїРѕСЂС‚РёРІРЅРѕРµ' | 'Р’СЃС‚СЂРµС‡Р° СЃРѕ РЎРїРёРєРµСЂРѕРј';

export default function EventsPage() {
  const { token, isAdmin, user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Show MainButton for hr_manager and admin
  const canCreate = isAdmin() || ['hr_manager','regional_hr','city_hr','regional_manager'].includes(user?.role || '');
  useEffect(() => {
    if (!canCreate || showCreateModal) return;
    showMainButton('РЎРѕР·РґР°С‚СЊ СЃРѕР±С‹С‚РёРµ', () => setShowCreateModal(true));
    return () => hideMainButton();
  }, [canCreate, showCreateModal]);

  const { data: events = [], isLoading } = useQuery<Event[]>({
    queryKey: ['events', debouncedSearch, typeFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (typeFilter !== 'all') params.set('event_type', typeFilter);
      const res = await fetch(`/api/events?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.events || [];
    },
    enabled: !!token,
  });

  const handleDelete = async (id: number) => {
    hapticFeedback('medium');
    if (!confirm('РЈРґР°Р»РёС‚СЊ СЌС‚Рѕ СЃРѕР±С‹С‚РёРµ?')) return;
    try {
      const res = await fetch(`/api/events/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        hapticFeedback('success');
        toast.success('РЎРѕР±С‹С‚РёРµ СѓРґР°Р»РµРЅРѕ');
        queryClient.invalidateQueries({ queryKey: ['events'] });
        if (expandedId === id) setExpandedId(null);
      } else {
        toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
        hapticFeedback('error');
      }
    } catch {
      toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
      hapticFeedback('error');
    }
  };

  const handleExport = async (eventId: number, title: string) => {
    try {
      hapticFeedback('light');
      const res = await fetch(`/api/events/${eventId}/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        let message = 'РќРµ СѓРґР°Р»РѕСЃСЊ СЌРєСЃРїРѕСЂС‚РёСЂРѕРІР°С‚СЊ Excel';
        try {
          const data = await res.json();
          if (data?.error) message = data.error;
        } catch {
          // ignore JSON parse errors
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(title || 'event').replace(/[\\/:*?"<>|]+/g, '_')}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Excel СЌРєСЃРїРѕСЂС‚РёСЂРѕРІР°РЅ');
      hapticFeedback('success');
    } catch (error) {
      console.error('Event export error:', error);
      toast.error(error instanceof Error ? error.message : 'РќРµ СѓРґР°Р»РѕСЃСЊ СЌРєСЃРїРѕСЂС‚РёСЂРѕРІР°С‚СЊ Excel');
      hapticFeedback('error');
    }
  };

  const typeFilters: { key: TypeFilter; label: string }[] = [
    { key: 'all', label: 'Р’СЃРµ' },
    { key: 'РРґРµРѕР»РѕРіРёС‡РµСЃРєРѕРµ', label: 'РРґРµРѕР»РѕРі.' },
    { key: 'Р Р°Р·РІР»РµРєР°С‚РµР»СЊРЅРѕРµ', label: 'Р Р°Р·РІР»РµРє.' },
    { key: 'РЎРїРѕСЂС‚РёРІРЅРѕРµ', label: 'РЎРїРѕСЂС‚' },
    { key: 'Р’СЃС‚СЂРµС‡Р° СЃРѕ РЎРїРёРєРµСЂРѕРј', label: 'РЎРїРёРєРµСЂ' },
  ];

  const headerOffset = 'calc(env(safe-area-inset-top) + 172px)';

  const emptyLabel =
    debouncedSearch || typeFilter !== 'all'
      ? 'РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ'
      : 'РќРµС‚ СЃРѕР±С‹С‚РёР№. РќР°Р¶РјРёС‚Рµ В«РЎРѕР·РґР°С‚СЊ СЃРѕР±С‹С‚РёРµВ».';

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-20">
      {/* Fixed Header */}
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-2"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-semibold text-[#d7d7d7] tracking-tight flex-1 text-center">
            РЎРѕР±С‹С‚РёСЏ
          </h1>
          {canCreate && (
            <button
              onClick={() => {
                hapticSelection();
                setShowCreateModal(true);
              }}
              className="absolute right-4 w-8 h-8 flex items-center justify-center rounded-full bg-blue-600"
            >
              <Plus size={18} className="text-white" />
            </button>
          )}
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-[24px] mb-3" style={glassStyle}>
          <Search size={16} className="text-white/60 flex-shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="РџРѕРёСЃРє СЃРѕР±С‹С‚РёР№..."
            className="flex-1 bg-transparent text-white placeholder-white/40 outline-none text-sm"
          />
        </div>

        {/* Type filter */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1">
          {typeFilters.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                hapticSelection();
                setTypeFilter(t.key);
              }}
              className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                typeFilter === t.key
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 space-y-3" style={{ paddingTop: headerOffset }}>
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div
              className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full"
              style={{ animation: 'spin 0.8s linear infinite' }}
            />
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Calendar size={40} className="text-gray-600" />
            <p className="text-gray-500 text-sm text-center">{emptyLabel}</p>
          </div>
        ) : (
          events.map((event) => {
            const typeMeta = EVENT_TYPE_META[event.event_type] || {
              emoji: 'рџ“‹',
              color: 'text-gray-400 bg-gray-500/10 border-gray-500/30',
            };
            const isExpanded = expandedId === event.id;

            return (
              <div key={event.id} className="rounded-3xl overflow-hidden" style={cardStyle}>
                {/* Photo */}
                {event.photo_url && (
                  <img
                    src={event.photo_url}
                    alt={event.title}
                    className="w-full h-40 object-cover"
                  />
                )}

                <div className="p-4">
                  {/* Type badge + title */}
                  <div className="flex items-start gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border flex-shrink-0 ${typeMeta.color}`}
                    >
                      {typeMeta.emoji} {event.event_type}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#d7d7d7] mb-2">{event.title}</h3>

                  {/* Meta row */}
                  <div className="space-y-1 mb-3">
                    {event.event_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-blue-400 flex-shrink-0" />
                        <span className="text-xs text-[#d7d7d7]/70">
                          {formatEventDate(event.event_date)}
                        </span>
                      </div>
                    )}
                    {event.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin size={13} className="text-red-400 flex-shrink-0" />
                        <span className="text-xs text-[#d7d7d7]/70">{event.location}</span>
                      </div>
                    )}
                    {event.city_name && (
                      <div className="flex items-center gap-1.5">
                        <Users size={13} className="text-purple-400 flex-shrink-0" />
                        <span className="text-xs text-[#d7d7d7]/70">{event.city_name}</span>
                      </div>
                    )}
                    {event.created_by_name && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-gray-500">
                          РЎРѕР·РґР°Р»: {event.created_by_name} {event.created_by_family_name || ''}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Description (expandable) */}
                  {event.description && (
                    <button
                      onClick={() => {
                        hapticSelection();
                        setExpandedId(isExpanded ? null : event.id);
                      }}
                      className="w-full flex items-center justify-between py-2 border-t border-gray-700/30 mb-2"
                    >
                      <span className="text-xs text-gray-400">РћРїРёСЃР°РЅРёРµ</span>
                      <ChevronRight
                        size={14}
                        className={`text-gray-500 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </button>
                  )}
                  {isExpanded && event.description && (
                    <p className="text-sm text-[#d7d7d7]/80 mb-3 leading-relaxed">
                      {event.description}
                    </p>
                  )}

                  {/* Actions */}
                  {canCreate && (
                    <div className="flex gap-2 pt-1 border-t border-gray-700/30">
                      <button
                        onClick={() => handleExport(event.id, event.title)}
                        className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium text-green-400 bg-green-500/10 border border-green-500/20"
                      >
                        <Download size={14} />
                        Excel
                      </button>
                      {canCreate && (
                        <button
                          onClick={() => handleDelete(event.id)}
                          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20"
                        >
                          <Trash2 size={14} />
                          РЈРґР°Р»РёС‚СЊ
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showCreateModal && (
        <CreateEventModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            queryClient.invalidateQueries({ queryKey: ['events'] });
          }}
        />
      )}

      <style jsx global>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}

