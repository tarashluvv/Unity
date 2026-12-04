'use client';

import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, UserCog, Edit2, X, Search, CheckSquare, Square } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  showMainButton,
  hideMainButton,
  showSecondaryButton,
  hideSecondaryButton,
  showConfirm,
  hapticFeedback,
  hapticSelection,
} from '@/lib/telegram-auth';

function roleLabel(role: string) {
  const map: Record<string, string> = {
    admin: 'РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ',
    regional_manager: 'Р РµРіРёРѕРЅР°Р»СЊРЅС‹Р№',
    view_only: 'РўРѕР»СЊРєРѕ С‡С‚РµРЅРёРµ',
    user: 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ',
  };
  return map[role] || role || 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ';
}

function roleColor(role: string) {
  switch (role) {
    case 'admin':
      return 'bg-red-500/20 text-red-300 border-red-500/30';
    case 'regional_manager':
    case 'regional_hr':
      return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    case 'city_hr':
    case 'hr_manager':
      return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
    case 'view_only':
      return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
    default:
      return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
  }
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const [editingUser, setEditingUser] = useState<any>(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [permissions, setPermissions] = useState({
    can_upload: true,
    can_edit: true,
    can_delete: false,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [selectedUsers, setSelectedUsers] = useState<Set<number>>(new Set());
  const [bulkRegion, setBulkRegion] = useState('');

  // в”Ђв”Ђ Telegram MainButton / SecondaryButton for the edit modal в”Ђв”Ђ
  useEffect(() => {
    if (!editingUser) {
      hideMainButton();
      hideSecondaryButton();
      return;
    }

    showMainButton('рџ’ѕ РЎРѕС…СЂР°РЅРёС‚СЊ', () => {
      saveUserRole();
    });

    showSecondaryButton('РћС‚РјРµРЅР°', () => {
      hapticSelection();
      setEditingUser(null);
    });

    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingUser, selectedRole, selectedRegion, permissions]);

  const { data: users = [], isLoading: usersLoading } = useQuery<any[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.users || [];
    },
    enabled: !!token,
  });

  const { data: regions = [] } = useQuery<any[]>({
    queryKey: ['admin-regions'],
    queryFn: async () => {
      const res = await fetch('/api/regions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.regions || [];
    },
    enabled: !!token,
  });

  const { data: loginRequests = [] } = useQuery<any[]>({
    queryKey: ['login-requests'],
    queryFn: async () => {
      const res = await fetch('/api/auth/password-login/resolve', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      return d.requests || [];
    },
    enabled: !!token,
    refetchInterval: 10000,
  });

  const resolveLogin = async (request_id: string, action: 'approve' | 'reject') => {
    const res = await fetch('/api/auth/password-login/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ request_id, action }),
    });
    const d = await res.json();
    if (res.ok) { toast.success(action === 'approve' ? 'Р’С…РѕРґ РѕРґРѕР±СЂРµРЅ' : 'Р—Р°РїСЂРѕСЃ РѕС‚РєР»РѕРЅС‘РЅ'); queryClient.invalidateQueries({ queryKey: ['login-requests'] }); }
    else toast.error(d.error || 'РћС€РёР±РєР°');
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.family_name?.toLowerCase().includes(q) ||
      u.telegram_id?.toString().includes(q);
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const allSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => selectedUsers.has(u.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(filteredUsers.map((u) => u.id)));
    }
  };

  const toggleSelectUser = (id: number) => {
    const next = new Set(selectedUsers);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedUsers(next);
  };

  const handleBulkAssignRegion = async () => {
    if (!bulkRegion || selectedUsers.size === 0) return;

    const confirmed = await showConfirm(
      `РќР°Р·РЅР°С‡РёС‚СЊ СЂРµРіРёРѕРЅ РґР»СЏ ${selectedUsers.size} РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№?`
    );
    if (!confirmed) return;

    hapticSelection();
    try {
      await Promise.all(
        Array.from(selectedUsers).map((userId) =>
          fetch(`/api/users/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ assignedRegionId: bulkRegion }),
          })
        )
      );
      hapticFeedback('success');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      const count = selectedUsers.size;
      setSelectedUsers(new Set());
      setBulkRegion('');
      toast.success(`РћР±РЅРѕРІР»РµРЅРѕ ${count} РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№`);
    } catch (err) {
      hapticFeedback('error');
      console.error(err);
      toast.error('РћС€РёР±РєР° РїСЂРё РѕР±РЅРѕРІР»РµРЅРёРё');
    }
  };

  const openEditModal = (user: any) => {
    hapticSelection();
    setEditingUser(user);
    setSelectedRole(user.role || 'user');
    setSelectedRegion(user.assigned_region_id || '');
    setPermissions(user.permissions || { can_upload: true, can_edit: true, can_delete: false });
  };

  const saveUserRole = async () => {
    if (!editingUser) return;
    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          role: selectedRole,
          assignedRegionId: selectedRegion || null,
          permissions,
        }),
      });
      const d = await res.json();
      if (d.success) {
        hapticFeedback('success');
        queryClient.invalidateQueries({ queryKey: ['admin-users'] });
        setEditingUser(null);
        toast.success('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РѕР±РЅРѕРІР»С‘РЅ');
      } else {
        hapticFeedback('error');
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ');
      }
    } catch (err) {
      hapticFeedback('error');
      toast.error('РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ');
      console.error(err);
    }
  };

  if (usersLoading) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center pb-20">
        <div className="w-10 h-10 border-4 border-gray-600 border-t-blue-400 rounded-full" />
      </div>
    );
  }

  const adminCount = users.filter((u) => u.role === 'admin').length;
  const managerCount = users.filter((u) => u.role === 'regional_manager').length;

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E]/80 backdrop-blur-md border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <h1 className="text-xl font-semibold text-center text-[#d7d7d7]">РџРѕР»СЊР·РѕРІР°С‚РµР»Рё</h1>
      </div>

      <div
        className="px-4 space-y-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        {/* Stats cards */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Р’СЃРµРіРѕ', value: users.length, icon: UserCog, color: 'text-blue-400' },
            { label: 'РђРґРјРёРЅРѕРІ', value: adminCount, icon: Shield, color: 'text-red-400' },
            { label: 'РњРµРЅРµРґР¶РµСЂРѕРІ', value: managerCount, icon: UserCog, color: 'text-purple-400' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div
              key={label}
              className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-3xl p-4 flex flex-col items-center"
            >
              <Icon size={18} className={`${color} mb-1`} />
              <div className="text-xl font-bold text-[#d7d7d7]">{value}</div>
              <div className="text-xs text-gray-400">{label}</div>
            </div>
          ))}
        </div>

        {/* Login requests */}
        <div className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-3xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#d7d7d7]">Р—Р°РїСЂРѕСЃС‹ РЅР° РІС…РѕРґ</h2>
          {loginRequests.filter((r:any)=>r.status==='pending').length === 0 ? (
            <p className="text-xs text-gray-500">РќРµС‚ РѕР¶РёРґР°СЋС‰РёС… Р·Р°РїСЂРѕСЃРѕРІ</p>
          ) : loginRequests.filter((r:any)=>r.status==='pending').map((r:any) => (
            <div key={r.id} className="flex items-center justify-between gap-2 bg-white/5 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-sm text-[#d7d7d7] truncate">{r.name} {r.family_name || ''} <span className="text-gray-400">({r.user_role})</span></div>
                <div className="text-xs text-gray-500">{new Date(r.requested_at).toLocaleString('ru-RU')} ? {r.client_type || 'web'}</div>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => resolveLogin(r.id,'approve')} className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs">РћРґРѕР±СЂРёС‚СЊ</button>
                <button onClick={() => resolveLogin(r.id,'reject')} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs">РћС‚РєР»РѕРЅРёС‚СЊ</button>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-gray-600/40 rounded-2xl">
          <Search size={16} className="text-gray-500 flex-shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="РџРѕРёСЃРє РїРѕ РёРјРµРЅРё РёР»Рё Telegram ID..."
            className="flex-1 bg-transparent text-[#d7d7d7] placeholder-gray-500 text-sm outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')}>
              <X size={14} className="text-gray-500" />
            </button>
          )}
        </div>

        {/* Role filter pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
          {['all', 'admin', 'regional_manager', 'user', 'view_only'].map((role) => (
            <button
              key={role}
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 border transition-colors ${
                roleFilter === role
                  ? 'bg-blue-600/30 border-blue-500/50 text-blue-300'
                  : 'bg-white/5 border-gray-600/40 text-gray-400'
              }`}
            >
              {role === 'all' ? 'Р’СЃРµ' : roleLabel(role)}
            </button>
          ))}
        </div>

        {/* Select all row */}
        {filteredUsers.length > 0 && (
          <div className="flex items-center gap-3 px-1">
            <button onClick={toggleSelectAll} className="text-gray-400">
              {allSelected ? (
                <CheckSquare size={18} className="text-blue-400" />
              ) : (
                <Square size={18} />
              )}
            </button>
            <span className="text-xs text-gray-500">
              {selectedUsers.size > 0
                ? `Р’С‹Р±СЂР°РЅРѕ: ${selectedUsers.size}`
                : `РџРѕРєР°Р·Р°РЅРѕ: ${filteredUsers.length}`}
            </span>
          </div>
        )}

        {/* User list */}
        <div className="space-y-2">
          {filteredUsers.map((user) => (
            <div
              key={user.id}
              className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4 flex items-center gap-3"
            >
              {/* Checkbox */}
              <button
                onClick={() => toggleSelectUser(user.id)}
                className="flex-shrink-0 text-gray-400"
              >
                {selectedUsers.has(user.id) ? (
                  <CheckSquare size={18} className="text-blue-400" />
                ) : (
                  <Square size={18} />
                )}
              </button>
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {user.profile_photo_url ? (
                  <img src={user.profile_photo_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-sm font-bold text-gray-300">
                    {(user.name || 'U')[0].toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#d7d7d7] truncate">
                  {user.name || `ID ${user.telegram_id}`}
                  {user.family_name ? ` ${user.family_name}` : ''}
                </p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${roleColor(user.role)}`}
                  >
                    {roleLabel(user.role)}
                  </span>
                  {user.assigned_region_name && (
                    <span className="text-xs text-gray-500">{user.assigned_region_name}</span>
                  )}
                </div>
                <div className="flex gap-1.5 mt-1.5">
                  {user.permissions?.can_upload && (
                    <span className="text-xs text-green-400">Р—Р°РіСЂСѓР·РєР°</span>
                  )}
                  {user.permissions?.can_edit && (
                    <span className="text-xs text-blue-400">В· Р РµРґ.</span>
                  )}
                  {user.permissions?.can_delete && (
                    <span className="text-xs text-red-400">В· РЈРґР°Р»РµРЅРёРµ</span>
                  )}
                </div>
              </div>
              <button
                onClick={() => openEditModal(user)}
                className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/10 text-gray-400 flex-shrink-0"
              >
                <Edit2 size={15} />
              </button>
            </div>
          ))}

          {filteredUsers.length === 0 && (
            <div className="text-center py-10 text-gray-500 text-sm">РџРѕР»СЊР·РѕРІР°С‚РµР»Рё РЅРµ РЅР°Р№РґРµРЅС‹</div>
          )}
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedUsers.size > 0 && (
        <div className="fixed bottom-20 inset-x-4 z-40">
          <div className="bg-[#1c1c1e] border border-gray-700/50 rounded-3xl p-4 shadow-2xl space-y-3">
            <p className="text-sm font-medium text-[#d7d7d7]">
              Р’С‹Р±СЂР°РЅРѕ: {selectedUsers.size} РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№
            </p>
            <div className="flex gap-2">
              <select
                value={bulkRegion}
                onChange={(e) => setBulkRegion(e.target.value)}
                className="flex-1 bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-sm text-[#d7d7d7] outline-none"
              >
                <option value="" className="bg-[#2c2c2e]">
                  РќР°Р·РЅР°С‡РёС‚СЊ СЂРµРіРёРѕРЅ...
                </option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id} className="bg-[#2c2c2e]">
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                onClick={handleBulkAssignRegion}
                disabled={!bulkRegion}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50"
              >
                РџСЂРёРјРµРЅРёС‚СЊ
              </button>
            </div>
            <button
              onClick={() => setSelectedUsers(new Set())}
              className="w-full py-2 rounded-xl bg-white/5 border border-gray-600/40 text-gray-300 text-sm"
            >
              РЎРЅСЏС‚СЊ РІС‹РґРµР»РµРЅРёРµ
            </button>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editingUser && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
            onClick={() => setEditingUser(null)}
          />
          <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-lg mx-auto">
            <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#d7d7d7]">Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ</h2>
                <button
                  onClick={() => setEditingUser(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-gray-300">
                {editingUser.name || `ID ${editingUser.telegram_id}`}
              </p>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Р РѕР»СЊ</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-sm text-[#d7d7d7] outline-none"
                >
                  <option value="user" className="bg-[#2c2c2e]">
                    РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ
                  </option>
                  <option value="regional_manager" className="bg-[#2c2c2e]">
                    Р РµРіРёРѕРЅР°Р»СЊРЅС‹Р№
                  </option>
                  <option value="admin" className="bg-[#2c2c2e]">
                    РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ
                  </option>
                  <option value="view_only" className="bg-[#2c2c2e]">
                    РўРѕР»СЊРєРѕ С‡С‚РµРЅРёРµ
                  </option>
                </select>
              </div>
              {selectedRole === 'regional_manager' && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Р РµРіРёРѕРЅ</label>
                  <select
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value)}
                    className="w-full bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-sm text-[#d7d7d7] outline-none"
                  >
                    <option value="" className="bg-[#2c2c2e]">
                      Р’С‹Р±РµСЂРёС‚Рµ СЂРµРіРёРѕРЅ
                    </option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id} className="bg-[#2c2c2e]">
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs text-gray-400 mb-2">РџСЂР°РІР° РґРѕСЃС‚СѓРїР°</label>
                <div className="space-y-2">
                  {[
                    { key: 'can_upload', label: 'Р—Р°РіСЂСѓР·РєР° С„Р°Р№Р»РѕРІ' },
                    { key: 'can_edit', label: 'Р РµРґР°РєС‚РёСЂРѕРІР°РЅРёРµ' },
                    { key: 'can_delete', label: 'РЈРґР°Р»РµРЅРёРµ' },
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permissions[key as keyof typeof permissions]}
                        onChange={(e) =>
                          setPermissions({ ...permissions, [key]: e.target.checked })
                        }
                        className="rounded"
                      />
                      <span className="text-sm text-gray-300">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={saveUserRole}
                  className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium"
                >
                  РЎРѕС…СЂР°РЅРёС‚СЊ
                </button>
                <button
                  onClick={() => setEditingUser(null)}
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

