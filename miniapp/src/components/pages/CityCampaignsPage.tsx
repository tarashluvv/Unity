'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Plus, Pencil, Trash2, X, Check, User } from 'lucide-react';
import { toast } from 'sonner';
import { showConfirm } from '@/lib/telegram-auth';
import CreateCampaignModal from '@/components/CreateCampaignModal';

interface Campaign {
  id: number;
  title: string;
  description: string;
  status: string;
  team_leader_name?: string;
}
interface Category {
  id: number;
  name: string;
  type: string;
}
interface Region {
  id: number;
  name: string;
}
interface City {
  id: number;
  name: string;
  region_id: number;
}

const statusColors: Record<string, string> = {
  РџСЂРµС‚РµРЅРґРµРЅС‚: 'bg-orange-500/20 border-orange-500/30 text-orange-400',
  РўРёРјР»РёРґРµСЂ: 'bg-green-500/20 border-green-500/30 text-green-400',
};

export default function CityCampaignsPage({
  categoryId,
  regionId,
  cityId,
}: {
  categoryId: number;
  regionId: number;
  cityId: number;
}) {
  const { token, isAdmin } = useAuth();
  const { navigate, goBack } = useNavigation();
  const queryClient = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await fetch('/api/categories', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      return d.categories || [];
    },
    enabled: !!token,
  });

  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['regions', categoryId],
    queryFn: async () => {
      const res = await fetch(`/api/regions?category_id=${categoryId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.regions || [];
    },
    enabled: !!token,
  });

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ['cities', regionId],
    queryFn: async () => {
      const res = await fetch(`/api/cities?region_id=${regionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.cities || [];
    },
    enabled: !!token,
  });

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ['city-campaigns', cityId],
    queryFn: async () => {
      const res = await fetch(
        `/api/campaigns?category_id=${categoryId}&region_id=${regionId}&city_id=${cityId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const d = await res.json();
      return d.campaigns || [];
    },
    enabled: !!token,
  });

  const category = categories.find((c) => c.id === categoryId);
  const region = regions.find((r) => r.id === regionId);
  const city = cities.find((c) => c.id === cityId);

  const handleEditCampaign = async (id: number) => {
    if (!editingTitle.trim() || !token) return;
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: editingTitle.trim() }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['city-campaigns', cityId] });
        setEditingId(null);
      } else {
        toast.error(d.error || 'РћС€РёР±РєР° РѕР±РЅРѕРІР»РµРЅРёСЏ');
      }
    } catch (err) {
      console.error(err);
      toast.error('РћС€РёР±РєР° СЃРµС‚Рё');
    }
  };

  const handleDeleteCampaign = async (id: number, title: string) => {
    const confirmed = await showConfirm(`РЈРґР°Р»РёС‚СЊ РєР°РјРїР°РЅРёСЋ В«${title}В»? Р”РµР№СЃС‚РІРёРµ РЅРµРѕР±СЂР°С‚РёРјРѕ.`);
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['city-campaigns', cityId] });
        toast.success('РљР°РјРїР°РЅРёСЏ СѓРґР°Р»РµРЅР°');
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ');
      }
    } catch (err) {
      console.error(err);
      toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-3"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <button onClick={goBack} className="w-full text-center">
          <p className="text-xs text-gray-400">
            {category?.name} В· {region?.name}
          </p>
          <h1 className="text-xl font-semibold text-[#d7d7d7]">{city?.name || '...'}</h1>
        </button>
      </div>

      <div
        className="px-4 pt-6 space-y-3"
        style={{
          marginTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 pl-1">
          Р“Рљ В· Р“СЂР°Р¶РґР°РЅСЃРєРёРµ РєР°РјРїР°РЅРёРё
        </p>

        {campaigns.map((campaign) => {
          const isEditing = editingId === campaign.id;
          const statusClass =
            statusColors[campaign.status] || 'bg-gray-500/20 border-gray-500/30 text-gray-400';

          return (
            <div
              key={campaign.id}
              className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl overflow-hidden"
            >
              {isEditing ? (
                <div className="flex items-center gap-2 px-4 py-3">
                  <input
                    autoFocus
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    className="flex-1 bg-transparent border-b border-gray-500 text-[#d7d7d7] outline-none text-sm py-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleEditCampaign(campaign.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                  <button
                    onClick={() => handleEditCampaign(campaign.id)}
                    className="text-green-400"
                  >
                    <Check size={18} />
                  </button>
                  <button onClick={() => setEditingId(null)} className="text-gray-400">
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <button
                  className="w-full flex items-start justify-between px-4 py-4 hover:bg-white/5 transition-all text-left gap-3"
                  onClick={() =>
                    navigate({
                      page: 'campaign-files',
                      categoryId,
                      regionId,
                      campaignId: campaign.id,
                    })
                  }
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-[#d7d7d7] font-medium truncate">{campaign.title}</p>
                    {campaign.team_leader_name && (
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                        <User size={11} /> {campaign.team_leader_name}
                      </p>
                    )}
                    {campaign.description && (
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {campaign.description}
                      </p>
                    )}
                    <span
                      className={`inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusClass}`}
                    >
                      {campaign.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0 mt-1">
                    {isAdmin() && (
                      <>
                        <span
                          className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(campaign.id);
                            setEditingTitle(campaign.title);
                          }}
                        >
                          <Pencil size={14} />
                        </span>
                        <span
                          className="p-1.5 rounded-lg hover:bg-white/10 text-red-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCampaign(campaign.id, campaign.title);
                          }}
                        >
                          <Trash2 size={14} />
                        </span>
                      </>
                    )}
                    <ChevronRight size={18} className="text-gray-400" />
                  </div>
                </button>
              )}
            </div>
          );
        })}

        {campaigns.length === 0 && (
          <div className="text-center py-10">
            <p className="text-gray-400 text-sm">РќРµС‚ РіСЂР°Р¶РґР°РЅСЃРєРёС… РєР°РјРїР°РЅРёР№</p>
          </div>
        )}

        {isAdmin() && (
          <button
            onClick={() => setShowCreate(true)}
            className="w-full flex items-center justify-center gap-2 py-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-blue-400 text-sm"
          >
            <Plus size={18} /> Р”РѕР±Р°РІРёС‚СЊ Р“Рљ
          </button>
        )}
      </div>

      <CreateCampaignModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['city-campaigns', cityId] })}
        token={token}
        defaultCategoryId={categoryId}
        defaultRegionId={regionId}
        defaultCityId={cityId}
      />
    </div>
  );
}

