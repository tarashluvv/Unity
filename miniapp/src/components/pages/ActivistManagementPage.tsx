'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users, Search, Eye, Trash2, Phone, MapPin, Briefcase, Upload, Plus } from 'lucide-react';
import CreateActivistModal from '@/components/CreateActivistModal';
import ActivistImportModal from '@/components/ActivistImportModal';
import { hapticSelection, hapticFeedback } from '@/lib/telegram-auth';
import { toast } from 'sonner';

export default function ActivistManagementPage() {
  const { token } = useAuth();
  const { navigate } = useNavigation();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => { const t = setTimeout(() => setDebouncedSearch(searchTerm), 350); return () => clearTimeout(t); }, [searchTerm]);

  const { data, isLoading } = useQuery({
    queryKey: ['activists', debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await fetch(`/api/activists?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.activists || [];
    },
    enabled: !!token,
  });

  const activists = data ?? [];

  const handleDelete = async (id: number) => {
    hapticFeedback('medium');
    if (!confirm('РЈРґР°Р»РёС‚СЊ Р°РєС‚РёРІРёСЃС‚Р°?')) return;
    const res = await fetch(`/api/activists/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) { toast.success('РђРєС‚РёРІРёСЃС‚ СѓРґР°Р»С‘РЅ'); queryClient.invalidateQueries({ queryKey: ['activists'] }); }
    else { const err = await res.json().catch(() => ({})); toast.error(err.error || 'РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ'); }
  };

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-20">
      <div className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <h1 className="text-2xl text-center font-semibold text-[#d7d7d7] mb-3">РђРєС‚РёРІРёСЃС‚С‹</h1>
        <div className="flex gap-2 mb-3">
          <button onClick={() => setShowCreateModal(true)} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-blue-600 text-white text-sm"><Plus size={16}/>Р”РѕР±Р°РІРёС‚СЊ</button>
          <button onClick={() => setShowImportModal(true)} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-white/10 text-white text-sm"><Upload size={16}/>РРјРїРѕСЂС‚ XLSX</button>
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-[24px] bg-white/10">
          <Search size={16} className="text-white/60" />
          <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="РџРѕРёСЃРє РїРѕ Р¤РРћ, С‚РµР»РµС„РѕРЅСѓ, Telegram..." className="flex-1 bg-transparent text-white placeholder-white/40 outline-none text-sm" />
        </div>
      </div>

      <div className="px-4 space-y-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 190px)' }}>
        {isLoading ? <div className="text-center text-gray-400 py-16">Р—Р°РіСЂСѓР·РєР°...</div> : activists.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3"><Users size={40} className="text-gray-600" /><p className="text-gray-500 text-sm">РђРєС‚РёРІРёСЃС‚РѕРІ РЅРµС‚</p></div>
        ) : activists.map((a: any) => {
          const name = a.full_name || `${a.last_name || ''} ${a.first_name || ''}`.trim();
          return (
            <div key={a.id} className="rounded-3xl p-4 bg-white/8 border border-white/10">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="text-base font-semibold text-[#d7d7d7] flex-1">{name}</h3>
                {a.role_title && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300">{a.role_title}</span>}
              </div>
              <div className="space-y-1 mb-3 text-xs text-[#d7d7d7]/70">
                {a.city_name && <div className="flex items-center gap-1.5"><MapPin size={13} className="text-purple-400" />{a.city_name}</div>}
                {a.phone && <div className="flex items-center gap-1.5"><Phone size={13} className="text-green-400" />{a.phone}</div>}
                {a.telegram && <div className="flex items-center gap-1.5"><span className="text-sky-400">@</span>{String(a.telegram).replace(/^@/, '')}</div>}
                {a.project && <div className="flex items-center gap-1.5"><Briefcase size={13} className="text-orange-400" />{a.project}</div>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => { hapticSelection(); navigate({ page: 'activist-detail', activistId: a.id }); }} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-medium text-blue-400 bg-blue-500/10 border border-blue-500/20"><Eye size={14}/>РћС‚РєСЂС‹С‚СЊ</button>
                <button onClick={() => handleDelete(a.id)} className="px-4 py-2 rounded-2xl text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20"><Trash2 size={14}/></button>
              </div>
            </div>
          );
        })}
      </div>

      {showCreateModal && <CreateActivistModal onClose={() => setShowCreateModal(false)} onSuccess={() => { setShowCreateModal(false); queryClient.invalidateQueries({ queryKey: ['activists'] }); }} />}
      {showImportModal && <ActivistImportModal onClose={() => setShowImportModal(false)} onSuccess={() => { setShowImportModal(false); queryClient.invalidateQueries({ queryKey: ['activists'] }); }} />}
    </div>
  );
}

