'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  ChevronRight,
  Plus,
  FileText,
  Pencil,
  Trash2,
  X,
  Check,
  Download,
  Eye,
} from 'lucide-react';

interface Category {
  id: number;
  name: string;
  type: string;
}
interface Region {
  id: number;
  name: string;
  category_id: number;
}
interface FileItem {
  id: number;
  file_name: string;
  file_url: string;
  file_type: string;
  description: string;
  version: number;
  is_latest: boolean;
  created_at: string;
  telegram_file_id?: string;
}

const regionColors = [
  'bg-blue-500/20 border-blue-500/30 text-blue-400',
  'bg-orange-500/20 border-orange-500/30 text-orange-400',
  'bg-green-500/20 border-green-500/30 text-green-400',
  'bg-purple-500/20 border-purple-500/30 text-purple-400',
  'bg-rose-500/20 border-rose-500/30 text-rose-400',
  'bg-teal-500/20 border-teal-500/30 text-teal-400',
];

export default function CampaignDetailPage({ categoryId }: { categoryId: number }) {
  const { token, isAdmin } = useAuth();
  const { navigate, goBack } = useNavigation();
  const queryClient = useQueryClient();

  const [addingRegion, setAddingRegion] = useState(false);
  const [newRegionName, setNewRegionName] = useState('');
  const [editingRegionId, setEditingRegionId] = useState<number | null>(null);
  const [editingRegionName, setEditingRegionName] = useState('');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await fetch('/api/categories', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      return d.categories || [];
    },
    enabled: !!token,
  });

  const category = categories.find((c) => c.id === categoryId) || null;

  const { data: regions = [], isLoading: regLoading } = useQuery<Region[]>({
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

  const { data: files = [], isLoading: filesLoading } = useQuery<FileItem[]>({
    queryKey: ['files-bek', categoryId],
    queryFn: async () => {
      const res = await fetch(`/api/files?category_id=${categoryId}&latest_only=true`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.files || [];
    },
    enabled: !!token && (category?.type === 'bek' || category?.type === 'unity'),
  });

  const handleDownload = async (file: FileItem) => {
    if (!file.telegram_file_id) return;
    try {
      const chatId = (window as any).Telegram?.WebApp?.initDataUnsafe?.user?.id;
      if (chatId) {
        await fetch('/api/telegram/send-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
          body: JSON.stringify({ chatId, fileId: file.telegram_file_id, fileName: file.file_name }),
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddRegion = async () => {
    if (!newRegionName.trim() || !token) return;
    try {
      const res = await fetch('/api/regions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newRegionName.trim(), category_id: categoryId }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['regions', categoryId] });
        setNewRegionName('');
        setAddingRegion(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditRegion = async (regionId: number) => {
    if (!editingRegionName.trim() || !token) return;
    try {
      const res = await fetch(`/api/regions/${regionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: editingRegionName.trim() }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['regions', categoryId] });
        setEditingRegionId(null);
        setEditingRegionName('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteRegion = async (regionId: number) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/regions/${regionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) queryClient.invalidateQueries({ queryKey: ['regions', categoryId] });
    } catch (err) {
      console.error(err);
    }
  };

  const isLoading = regLoading || (category?.type === 'bek' && filesLoading);

  if (!category || isLoading) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const isCampaigns = category.type === 'campaigns';
  const isCampus = category.type === 'campus';
  const isBek = category.type === 'bek';
  const isUnity = category.type === 'unity';
  const isRepublican = category.type === 'republican_teams';
  const showRegions = isCampaigns || isCampus || isRepublican;
  const canEditRegions = isRepublican || isAdmin();

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-4"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}
      >
        <button onClick={goBack} className="w-full flex items-center gap-3 text-left">
          <div className="flex-1 text-center">
            <h1 className="text-xl font-semibold text-[#d7d7d7]">{category.name}</h1>
          </div>
        </button>
      </div>

      <div
        className="px-4 pt-6 space-y-3"
        style={{ marginTop: 'calc(env(safe-area-inset-top) + 60px)' }}
      >
        {showRegions && (
          <>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 pl-1">
              {isRepublican ? 'РџРѕРґРєР°С‚РµРіРѕСЂРёРё' : 'Р РµРіРёРѕРЅС‹'}
            </p>
            {regions.map((region, index) => {
              const isEditing = editingRegionId === region.id;
              const colorClass = regionColors[index % regionColors.length];
              return (
                <div
                  key={region.id}
                  className={`backdrop-blur-md border rounded-2xl overflow-hidden ${colorClass}`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 px-4 py-3">
                      <input
                        autoFocus
                        value={editingRegionName}
                        onChange={(e) => setEditingRegionName(e.target.value)}
                        className="flex-1 bg-transparent border-b border-current text-[#d7d7d7] outline-none text-sm py-1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleEditRegion(region.id);
                          if (e.key === 'Escape') setEditingRegionId(null);
                        }}
                      />
                      <button
                        onClick={() => handleEditRegion(region.id)}
                        className="text-green-400"
                      >
                        <Check size={18} />
                      </button>
                      <button onClick={() => setEditingRegionId(null)} className="text-gray-400">
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <button
                      className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/5 transition-all"
                      onClick={() =>
                        navigate({ page: 'region-detail', categoryId, regionId: region.id })
                      }
                    >
                      <div className="flex items-center gap-3">
                        <MapPin size={18} />
                        <span className="font-medium text-[#d7d7d7]">{region.name}</span>
                      </div>
                      {isAdmin() && (
                        <>
                          <span
                            className="p-1.5 rounded-lg hover:bg-white/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingRegionId(region.id);
                              setEditingRegionName(region.name);
                            }}
                          >
                            <Pencil size={14} />
                          </span>
                          <span
                            className="p-1.5 rounded-lg hover:bg-white/10 text-red-400"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRegion(region.id);
                            }}
                          >
                            <Trash2 size={14} />
                          </span>
                        </>
                      )}
                      <div className="flex items-center gap-2">
                        <ChevronRight size={18} className="text-gray-400" />
                      </div>
                    </button>
                  )}
                </div>
              );
            })}

            {canEditRegions && (
              <>
                {addingRegion ? (
                  <div className="flex items-center gap-2 px-4 py-3 bg-white/5 border border-gray-600/40 rounded-2xl">
                    <input
                      autoFocus
                      value={newRegionName}
                      onChange={(e) => setNewRegionName(e.target.value)}
                      placeholder="РќР°Р·РІР°РЅРёРµ РїРѕРґРєР°С‚РµРіРѕСЂРёРё..."
                      className="flex-1 bg-transparent text-[#d7d7d7] outline-none text-sm placeholder-gray-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddRegion();
                        if (e.key === 'Escape') {
                          setAddingRegion(false);
                          setNewRegionName('');
                        }
                      }}
                    />
                    <button onClick={handleAddRegion} className="text-green-400">
                      <Check size={18} />
                    </button>
                    <button
                      onClick={() => {
                        setAddingRegion(false);
                        setNewRegionName('');
                      }}
                      className="text-gray-400"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setAddingRegion(true)}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-blue-400 text-sm"
                  >
                    <Plus size={18} /> Р”РѕР±Р°РІРёС‚СЊ РїРѕРґРєР°С‚РµРіРѕСЂРёСЋ
                  </button>
                )}
              </>
            )}

            {regions.length === 0 && !addingRegion && (
              <div className="text-center py-10">
                <p className="text-gray-400 text-sm">РќРµС‚ РґР°РЅРЅС‹С…</p>
              </div>
            )}
          </>
        )}

        {(isBek || isUnity) && (
          <>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 pl-1">Р¤Р°Р№Р»С‹</p>
            {files.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto text-gray-600 mb-3" size={40} />
                <p className="text-gray-400 text-sm">Р¤Р°Р№Р»РѕРІ РїРѕРєР° РЅРµС‚</p>
              </div>
            ) : (
              <div className="space-y-3">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4 flex items-start gap-3"
                  >
                    <FileText className="text-blue-400 mt-0.5 flex-shrink-0" size={22} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[#d7d7d7] font-medium truncate">{file.file_name}</p>
                      {file.description && (
                        <p className="text-xs text-gray-400 mt-0.5">{file.description}</p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">{file.created_at.slice(0, 10)}</p>
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                      {file.file_url && (
                        <a
                          href={file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/10 text-gray-300"
                        >
                          <Eye size={15} />
                        </a>
                      )}
                      {file.telegram_file_id && (
                        <button
                          className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/10 text-gray-300"
                          onClick={() => handleDownload(file)}
                        >
                          <Download size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

