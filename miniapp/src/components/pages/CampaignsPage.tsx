'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Folder, FileText, Users, Building, Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import { toast } from 'sonner';
import { showConfirm } from '@/lib/telegram-auth';

interface Category {
  id: number;
  name: string;
  type: string;
  created_at: string;
}

const categoryIcons: Record<string, any> = {
  campaigns: Folder,
  campus: Building,
  bek: FileText,
  republican_teams: Users,
  unity: Folder,
};

const typeOptions = [
  { value: 'campaigns', label: 'РљР°РјРїР°РЅРёРё' },
  { value: 'campus', label: 'РљР°РјРїСѓСЃС‹' },
  { value: 'bek', label: 'Р‘Р­Рљ' },
  { value: 'republican_teams', label: 'Р РµСЃРїСѓР±Р»РёРєР°РЅСЃРєРёРµ РєРѕРјР°РЅРґС‹' },
  { value: 'unity', label: 'Unity' },
];

export default function CampaignsPage() {
  const { token, isAdmin } = useAuth();
  const { navigate } = useNavigation();
  const queryClient = useQueryClient();

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('campaigns');
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: categories = [], isLoading } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await fetch('/api/categories', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.categories || [];
    },
    enabled: !!token,
  });

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newName.trim(), type: newType }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['categories'] });
        toast.success('РљР°С‚РµРіРѕСЂРёСЏ СЃРѕР·РґР°РЅР°');
        setShowCreateModal(false);
        setNewName('');
        setNewType('campaigns');
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ');
      }
    } catch (e) {
      console.error(e);
      toast.error('РћС€РёР±РєР° СЃРѕР·РґР°РЅРёСЏ');
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (cat: Category, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCategory(cat);
    setEditName(cat.name);
    setEditType(cat.type);
  };

  const handleSaveEdit = async () => {
    if (!editingCategory || !editName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/categories/${editingCategory.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: editName.trim(), type: editType }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['categories'] });
        toast.success('РљР°С‚РµРіРѕСЂРёСЏ РѕР±РЅРѕРІР»РµРЅР°');
        setEditingCategory(null);
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ');
      }
    } catch (e) {
      console.error(e);
      toast.error('РћС€РёР±РєР° РѕР±РЅРѕРІР»РµРЅРёСЏ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category, e: React.MouseEvent) => {
    e.stopPropagation();
    // FIX: use Telegram-native confirm dialog instead of browser confirm()
    const confirmed = await showConfirm(
      `РЈРґР°Р»РёС‚СЊ РєР°С‚РµРіРѕСЂРёСЋ В«${cat.name}В»? Р­С‚Рѕ РґРµР№СЃС‚РІРёРµ РЅРµРѕР±СЂР°С‚РёРјРѕ.`
    );
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/categories/${cat.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['categories'] });
        toast.success('РљР°С‚РµРіРѕСЂРёСЏ СѓРґР°Р»РµРЅР°');
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ');
      }
    } catch (e) {
      console.error(e);
      toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
    }
  };

  const glassStyle = {
    background: 'rgba(180, 180, 185, 0.55)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    boxShadow: '0 4px 24px rgba(0,0,0,0.25)',
    borderTop: '1px solid rgba(255,255,255,0.38)',
    borderBottom: '1px solid rgba(255,255,255,0.38)',
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center pb-20">
        <div className="w-12 h-12 border-4 border-gray-400 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-20">
      {/* Header */}
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-400/50 px-4 flex items-end pb-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 16px)',
          minHeight: 'calc(env(safe-area-inset-top) + 64px)',
        }}
      >
        <div className="flex-1" />
        <h1 className="flex-1 text-2xl text-center font-semibold text-[#d7d7d7] tracking-tight">
          РљР°С‚РµРіРѕСЂРёРё
        </h1>
        <div className="flex-1 flex justify-end">
          {isAdmin() && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-400"
            >
              <Plus size={20} />
            </button>
          )}
        </div>
      </div>

      <div
        className="px-4 py-6 space-y-4"
        style={{ marginTop: 'calc(env(safe-area-inset-top) + 60px)' }}
      >
        <div className="grid grid-cols-2 gap-4">
          {categories.map((category) => {
            const Icon = categoryIcons[category.type] || Folder;
            return (
              <button
                key={category.id}
                onClick={() => navigate({ page: 'campaign-detail', categoryId: category.id })}
                className="rounded-3xl p-6 hover:opacity-80 transition-all flex flex-col items-center justify-center gap-3 min-h-[160px] relative"
                style={glassStyle}
              >
                {/* Admin action buttons */}
                {isAdmin() && (
                  <div className="absolute top-3 right-3 flex gap-1.5">
                    <span
                      onClick={(e) => openEdit(category, e)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-black/20 text-white/70 hover:bg-black/40"
                    >
                      <Pencil size={12} />
                    </span>
                    <span
                      onClick={(e) => handleDelete(category, e)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/40"
                    >
                      <Trash2 size={12} />
                    </span>
                  </div>
                )}
                <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center">
                  <Icon className="w-8 h-8 text-blue-400" />
                </div>
                <h3 className="text-sm font-semibold text-[#d7d7d7] text-center">
                  {category.name}
                </h3>
                <span className="text-xs text-gray-400 px-2 py-0.5 bg-black/10 rounded-full">
                  {typeOptions.find((t) => t.value === category.type)?.label || category.type}
                </span>
              </button>
            );
          })}
        </div>

        {categories.length === 0 && (
          <div className="text-center py-12">
            <Folder className="mx-auto text-gray-600 mb-3" size={40} />
            <p className="text-gray-400">РќРµС‚ РєР°С‚РµРіРѕСЂРёР№</p>
            {isAdmin() && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 px-4 py-2 bg-blue-600/20 border border-blue-500/30 rounded-2xl text-blue-400 text-sm"
              >
                РЎРѕР·РґР°С‚СЊ РїРµСЂРІСѓСЋ РєР°С‚РµРіРѕСЂРёСЋ
              </button>
            )}
          </div>
        )}
      </div>

      {/* в”Ђв”Ђ Create modal в”Ђв”Ђ */}
      {showCreateModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          />
          <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-sm mx-auto">
            <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6 space-y-5">
              {/* Modal header */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#d7d7d7]">РќРѕРІР°СЏ РєР°С‚РµРіРѕСЂРёСЏ</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Name */}
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">РќР°Р·РІР°РЅРёРµ</label>
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                  }}
                  placeholder="РќР°Р·РІР°РЅРёРµ РєР°С‚РµРіРѕСЂРёРё..."
                  className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-4 py-3 text-sm text-[#d7d7d7] placeholder-gray-500 outline-none focus:border-blue-500/60"
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">РўРёРї РєР°С‚РµРіРѕСЂРёРё</label>
                <div className="grid grid-cols-2 gap-2">
                  {typeOptions.map((opt) => {
                    const Icon = categoryIcons[opt.value] || Folder;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => setNewType(opt.value)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-colors text-left ${
                          newType === opt.value
                            ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                            : 'bg-white/5 border-gray-600/40 text-gray-400'
                        }`}
                      >
                        <Icon size={15} className="flex-shrink-0" />
                        <span className="text-xs leading-tight">{opt.label}</span>
                        {newType === opt.value && (
                          <Check size={13} className="ml-auto flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-1">
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim() || creating}
                  className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50"
                >
                  {creating ? 'РЎРѕР·РґР°РЅРёРµ...' : 'РЎРѕР·РґР°С‚СЊ'}
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-gray-600/40 text-gray-300 text-sm"
                >
                  РћС‚РјРµРЅР°
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* в”Ђв”Ђ Edit modal в”Ђв”Ђ */}
      {editingCategory && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
            onClick={() => setEditingCategory(null)}
          />
          <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-sm mx-auto">
            <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#d7d7d7]">Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ</h2>
                <button
                  onClick={() => setEditingCategory(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
                >
                  <X size={16} />
                </button>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1.5">РќР°Р·РІР°РЅРёРµ</label>
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveEdit();
                  }}
                  className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-4 py-3 text-sm text-[#d7d7d7] outline-none focus:border-blue-500/60"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-2">РўРёРї РєР°С‚РµРіРѕСЂРёРё</label>
                <div className="grid grid-cols-2 gap-2">
                  {typeOptions.map((opt) => {
                    const Icon = categoryIcons[opt.value] || Folder;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => setEditType(opt.value)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-colors text-left ${
                          editType === opt.value
                            ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                            : 'bg-white/5 border-gray-600/40 text-gray-400'
                        }`}
                      >
                        <Icon size={15} className="flex-shrink-0" />
                        <span className="text-xs leading-tight">{opt.label}</span>
                        {editType === opt.value && (
                          <Check size={13} className="ml-auto flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  onClick={handleSaveEdit}
                  disabled={!editName.trim() || saving}
                  className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50"
                >
                  {saving ? 'РЎРѕС…СЂР°РЅРµРЅРёРµ...' : 'РЎРѕС…СЂР°РЅРёС‚СЊ'}
                </button>
                <button
                  onClick={() => setEditingCategory(null)}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-gray-600/40 text-gray-300 text-sm"
                >
                  РћС‚РјРµРЅР°
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

