'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Breadcrumbs from '@/components/Breadcrumbs';
import FilePreview from '@/components/FilePreview';
import ShareToTelegram from '@/components/ShareToTelegram';
import UploadFileModal from '@/components/UploadFileModal';
import BulkFileActions, { BulkFileCheckbox } from '@/components/BulkFileActions';
import VersionComparison from '@/components/VersionComparison';
import {
  ChevronRight,
  Plus,
  FileText,
  Pencil,
  Trash2,
  X,
  Check,
  QrCode,
  Download,
  ExternalLink,
  User,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  showConfirm,
  hapticFeedback,
  hapticSelection,
  downloadFile as tgDownloadFile,
  getUserData,
  showMainButton,
  hideMainButton,
  showSecondaryButton,
  hideSecondaryButton,
} from '@/lib/telegram-auth';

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
interface City {
  id: number;
  name: string;
  region_id: number;
}
interface FileItem {
  id: number;
  user_id?: number;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size?: number;
  description: string;
  version: number;
  is_latest: boolean;
  created_at: string;
  region_id?: number;
  telegram_file_id?: string;
  uploader_name?: string;
  uploader_family_name?: string;
}

const DIRECT_FILE_REGIONS = ['Р°СЃС‚Р°РЅР°', 'Р°Р»РјР°С‚С‹'];

export default function RegionDetailPage({
  categoryId,
  regionId,
}: {
  categoryId: number;
  regionId: number;
}) {
  const { token, user, hasPermission, isAdmin } = useAuth();
  const { navigate, goBack } = useNavigation();
  const queryClient = useQueryClient();

  const [addingCity, setAddingCity] = useState(false);
  const [newCityName, setNewCityName] = useState('');
  const [editingCityId, setEditingCityId] = useState<number | null>(null);
  const [editingCityName, setEditingCityName] = useState('');
  const [showQRCode, setShowQRCode] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  // в”Ђв”Ђ File-level QR, upload, bulk, version state в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  const [fileQrModal, setFileQrModal] = useState<{ url: string; name: string } | null>(null);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [versionModal, setVersionModal] = useState<string | null>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());
  const [downloading, setDownloading] = useState<number | null>(null);

  const toggleFile = (fileId: number) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };
  const exitBulkMode = () => {
    setBulkMode(false);
    setSelectedFiles(new Set());
  };

  const uploadRef = useRef(() => setUploadFileOpen(true));
  const bulkDownloadRef = useRef<() => void>(() => {});

  const canUpload = isAdmin() || hasPermission('can_upload');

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

  const category = categories.find((c) => c.id === categoryId) || null;
  const region = regions.find((r) => r.id === regionId) || null;
  const isRepublican = category?.type === 'republican_teams';
  const isDirect = isRepublican;
  const isCampaigns = category?.type === 'campaigns';
  const isCampus = category?.type === 'campus';

  const { data: campaignCities = [] } = useQuery<City[]>({
    queryKey: ['cities', regionId],
    queryFn: async () => {
      const res = await fetch(`/api/cities?region_id=${regionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.cities || [];
    },
    enabled: !!token && (isCampaigns || isCampus),
  });

  const { data: allFiles = [] } = useQuery<FileItem[]>({
    queryKey: ['files-direct', categoryId],
    queryFn: async () => {
      const res = await fetch(`/api/files?category_id=${categoryId}&latest_only=true`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.files || [];
    },
    enabled: !!token && isDirect,
  });
  const files = allFiles.filter((f) => f.region_id === regionId);

  // в”Ђв”Ђ Telegram MainButton for file upload в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  useEffect(() => {
    if (!isDirect) return;
    if (uploadFileOpen) return;
    if (bulkMode) {
      const count = selectedFiles.size;
      showMainButton(count > 0 ? `РЎРєР°С‡Р°С‚СЊ (${count})` : 'РЎРєР°С‡Р°С‚СЊ', () => bulkDownloadRef.current());
      showSecondaryButton('РћС‚РјРµРЅР°', exitBulkMode);
    } else {
      hideSecondaryButton();
      if (canUpload) {
        showMainButton('Р—Р°РіСЂСѓР·РёС‚СЊ С„Р°Р№Р»', () => uploadRef.current());
      } else {
        hideMainButton();
      }
    }
    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDirect, bulkMode, selectedFiles.size, canUpload, uploadFileOpen]);

  const handleDownloadFile = async (file: FileItem) => {
    if (downloading === file.id) return;
    hapticSelection();
    setDownloading(file.id);
    try {
      if (file.file_url) {
        const accepted = await tgDownloadFile(file.file_url, file.file_name);
        if (accepted) {
          hapticFeedback('success');
          toast.success('Р¤Р°Р№Р» СЃРєР°С‡Р°РЅ');
          setDownloading(null);
          return;
        }
      }
      if (!file.telegram_file_id) {
        setDownloading(null);
        return;
      }
      const tgUser = getUserData();
      const chatId = tgUser?.id;
      if (chatId) {
        await fetch('/api/telegram/send-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
          body: JSON.stringify({ chatId, fileId: file.telegram_file_id, fileName: file.file_name }),
        });
        hapticFeedback('success');
        toast.success('Р¤Р°Р№Р» РѕС‚РїСЂР°РІР»РµРЅ РІ Telegram');
      }
    } catch (e) {
      hapticFeedback('error');
      console.error(e);
    } finally {
      setDownloading(null);
    }
  };

  const handleBulkDownload = async () => {
    if (selectedFiles.size === 0) return;
    const selected = files.filter((f) => selectedFiles.has(f.id));
    hapticSelection();
    let sent = 0;
    for (const file of selected) {
      try {
        if (file.file_url) {
          const accepted = await tgDownloadFile(file.file_url, file.file_name);
          if (accepted) {
            sent++;
            continue;
          }
        }
        if (file.telegram_file_id) {
          const tgUser = getUserData();
          const chatId = tgUser?.id;
          if (chatId) {
            await fetch('/api/telegram/send-file', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token || ''}`,
              },
              body: JSON.stringify({
                chatId,
                fileId: file.telegram_file_id,
                fileName: file.file_name,
              }),
            });
            sent++;
          }
        }
      } catch (e) {
        console.error(e);
      }
    }
    hapticFeedback('success');
    toast.success(`РћС‚РїСЂР°РІР»РµРЅРѕ С„Р°Р№Р»РѕРІ: ${sent}`);
    exitBulkMode();
  };

  const handleBulkDelete = async () => {
    if (selectedFiles.size === 0) return;
    if (!isAdmin() && !hasPermission('can_delete')) {
      hapticFeedback('warning');
      toast.error('рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ С„Р°Р№Р»С‹');
      return;
    }
    const confirmed = await showConfirm(`РЈРґР°Р»РёС‚СЊ ${selectedFiles.size} С„Р°Р№Р»(РѕРІ)?`);
    if (!confirmed) return;
    hapticSelection();
    let deleted = 0;
    for (const fileId of selectedFiles) {
      try {
        const res = await fetch(`/api/files/${fileId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) deleted++;
      } catch (e) {
        console.error(e);
      }
    }
    hapticFeedback(deleted > 0 ? 'success' : 'error');
    toast.success(`РЈРґР°Р»РµРЅРѕ С„Р°Р№Р»РѕРІ: ${deleted}`);
    queryClient.invalidateQueries({ queryKey: ['files-direct', categoryId] });
    exitBulkMode();
  };

  useEffect(() => {
    bulkDownloadRef.current = handleBulkDownload;
  });

  const showFileQR = async (file: FileItem) => {
    hapticSelection();
    try {
      const params = new URLSearchParams({ type: 'file', id: String(file.id) });
      const res = await fetch(`/api/qr-code?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) setFileQrModal({ url: d.qrUrl, name: file.file_name });
    } catch (e) {
      console.error(e);
    }
  };

  const generateQRCode = async () => {
    try {
      const res = await fetch(`/api/qr-code?type=city&id=${regionId}&size=300`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        setQrCodeUrl(d.qrUrl);
        setShowQRCode(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteFile = async (fileId: number) => {
    if (!isAdmin() && !hasPermission('can_delete')) {
      hapticFeedback('warning');
      toast.error('рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ С„Р°Р№Р»С‹');
      return;
    }
    const confirmed = await showConfirm('РЈРґР°Р»РёС‚СЊ СЌС‚РѕС‚ С„Р°Р№Р»?');
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        hapticFeedback('success');
        toast.success('Р¤Р°Р№Р» СѓРґР°Р»С‘РЅ');
        queryClient.invalidateQueries({ queryKey: ['files-direct', categoryId] });
      } else {
        hapticFeedback('error');
        toast.error(data.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ');
      }
    } catch (e) {
      hapticFeedback('error');
      console.error(e);
      toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
    }
  };

  const handleAddCity = async () => {
    if (!newCityName.trim() || !token) return;
    try {
      const res = await fetch('/api/cities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newCityName.trim(), region_id: regionId }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['cities', regionId] });
        toast.success('Р“РѕСЂРѕРґ РґРѕР±Р°РІР»РµРЅ');
        setAddingCity(false);
        setNewCityName('');
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ РґРѕР±Р°РІРёС‚СЊ');
      }
    } catch (err) {
      console.error(err);
      toast.error('РћС€РёР±РєР° РґРѕР±Р°РІР»РµРЅРёСЏ РіРѕСЂРѕРґР°');
    }
  };

  const handleEditCity = async (cityId: number) => {
    if (!editingCityName.trim() || !token) return;
    try {
      const res = await fetch(`/api/cities/${cityId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: editingCityName.trim() }),
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['cities', regionId] });
        toast.success('Р“РѕСЂРѕРґ РѕР±РЅРѕРІР»С‘РЅ');
        setEditingCityId(null);
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ');
      }
    } catch (err) {
      console.error(err);
      toast.error('РћС€РёР±РєР° РѕР±РЅРѕРІР»РµРЅРёСЏ');
    }
  };

  const handleDeleteCity = async (cityId: number) => {
    const confirmed = await showConfirm('РЈРґР°Р»РёС‚СЊ СЌС‚РѕС‚ РіРѕСЂРѕРґ? Р”РµР№СЃС‚РІРёРµ РЅРµРѕР±СЂР°С‚РёРјРѕ.');
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/cities/${cityId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        queryClient.invalidateQueries({ queryKey: ['cities', regionId] });
        toast.success('Р“РѕСЂРѕРґ СѓРґР°Р»С‘РЅ');
      } else {
        toast.error(d.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ');
      }
    } catch (err) {
      console.error(err);
      toast.error('РћС€РёР±РєР° СѓРґР°Р»РµРЅРёСЏ');
    }
  };

  if (!category || !region) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <button onClick={goBack} className="w-full flex items-center gap-3 mb-2 text-left">
          <div className="flex-1 text-center">
            <p className="text-xs text-gray-400">{category?.name}</p>
            <h1 className="text-xl font-semibold text-[#d7d7d7]">{region?.name}</h1>
          </div>
        </button>
        <button
          onClick={generateQRCode}
          className="absolute top-[calc(var(--tg-safe-area-inset-top,env(safe-area-inset-top))+16px)] right-4 text-gray-400"
        >
          <QrCode size={20} />
        </button>
        <Breadcrumbs
          items={[
            { label: 'Р“Р»Р°РІРЅР°СЏ', onClick: () => navigate({ page: 'home' }) },
            {
              label: category?.name || '',
              onClick: () => navigate({ page: 'campaign-detail', categoryId }),
            },
            { label: region?.name || '' },
          ]}
        />
      </div>

      <div
        className="px-4 pt-6 space-y-3"
        style={{
          marginTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        {/* Campaigns type: show cities в†’ city-campaigns */}
        {isCampaigns && (
          <>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 pl-1">Р“РѕСЂРѕРґР°</p>
            {campaignCities.map((city) => {
              const isEditing = editingCityId === city.id;
              return (
                <div
                  key={city.id}
                  className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl overflow-hidden"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 px-4 py-3">
                      <input
                        autoFocus
                        value={editingCityName}
                        onChange={(e) => setEditingCityName(e.target.value)}
                        className="flex-1 bg-transparent border-b border-gray-500 text-[#d7d7d7] outline-none text-sm py-1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleEditCity(city.id);
                          if (e.key === 'Escape') setEditingCityId(null);
                        }}
                      />
                      <button onClick={() => handleEditCity(city.id)} className="text-green-400">
                        <Check size={18} />
                      </button>
                      <button onClick={() => setEditingCityId(null)} className="text-gray-400">
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <button
                      className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/5 transition-all"
                      onClick={() =>
                        navigate({ page: 'city-campaigns', categoryId, regionId, cityId: city.id })
                      }
                    >
                      <span className="text-[#d7d7d7] font-medium">{city.name}</span>
                      <div className="flex items-center gap-2">
                        {isAdmin() && (
                          <>
                            <span
                              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingCityId(city.id);
                                setEditingCityName(city.name);
                              }}
                            >
                              <Pencil size={14} />
                            </span>
                            <span
                              className="p-1.5 rounded-lg hover:bg-white/10 text-red-400"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCity(city.id);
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
            {isAdmin() &&
              (addingCity ? (
                <div className="flex items-center gap-2 px-4 py-3 bg-white/5 border border-gray-600/40 rounded-2xl">
                  <input
                    autoFocus
                    value={newCityName}
                    onChange={(e) => setNewCityName(e.target.value)}
                    placeholder="РќР°Р·РІР°РЅРёРµ РіРѕСЂРѕРґР°..."
                    className="flex-1 bg-transparent text-[#d7d7d7] outline-none text-sm placeholder-gray-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddCity();
                      if (e.key === 'Escape') {
                        setAddingCity(false);
                        setNewCityName('');
                      }
                    }}
                  />
                  <button onClick={handleAddCity} className="text-green-400">
                    <Check size={18} />
                  </button>
                  <button
                    onClick={() => {
                      setAddingCity(false);
                      setNewCityName('');
                    }}
                    className="text-gray-400"
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setAddingCity(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-blue-400 text-sm"
                >
                  <Plus size={18} /> Р”РѕР±Р°РІРёС‚СЊ РіРѕСЂРѕРґ
                </button>
              ))}
            {campaignCities.length === 0 && !addingCity && (
              <div className="text-center py-10">
                <p className="text-gray-400 text-sm">РќРµС‚ РіРѕСЂРѕРґРѕРІ</p>
              </div>
            )}
          </>
        )}

        {/* Campus type: show cities в†’ Р“Рљ (city-campaigns) */}
        {isCampus && (
          <>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 pl-1">Р“РѕСЂРѕРґР°</p>
            {campaignCities.map((city) => {
              const isEditing = editingCityId === city.id;
              return (
                <div
                  key={city.id}
                  className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl overflow-hidden"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 px-4 py-3">
                      <input
                        autoFocus
                        value={editingCityName}
                        onChange={(e) => setEditingCityName(e.target.value)}
                        className="flex-1 bg-transparent border-b border-gray-500 text-[#d7d7d7] outline-none text-sm py-1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleEditCity(city.id);
                          if (e.key === 'Escape') setEditingCityId(null);
                        }}
                      />
                      <button onClick={() => handleEditCity(city.id)} className="text-green-400">
                        <Check size={18} />
                      </button>
                      <button onClick={() => setEditingCityId(null)} className="text-gray-400">
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <button
                      className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/5 transition-all"
                      onClick={() =>
                        navigate({ page: 'city-campaigns', categoryId, regionId, cityId: city.id })
                      }
                    >
                      <span className="text-[#d7d7d7] font-medium">{city.name}</span>
                      <div className="flex items-center gap-2">
                        <span
                          className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCityId(city.id);
                            setEditingCityName(city.name);
                          }}
                        >
                          <Pencil size={14} />
                        </span>
                        <span
                          className="p-1.5 rounded-lg hover:bg-white/10 text-red-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCity(city.id);
                          }}
                        >
                          <Trash2 size={14} />
                        </span>
                        <ChevronRight size={18} className="text-gray-400" />
                      </div>
                    </button>
                  )}
                </div>
              );
            })}
            {addingCity ? (
              <div className="flex items-center gap-2 px-4 py-3 bg-white/5 border border-gray-600/40 rounded-2xl">
                <input
                  autoFocus
                  value={newCityName}
                  onChange={(e) => setNewCityName(e.target.value)}
                  placeholder="РќР°Р·РІР°РЅРёРµ РіРѕСЂРѕРґР°..."
                  className="flex-1 bg-transparent text-[#d7d7d7] outline-none text-sm placeholder-gray-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCity();
                    if (e.key === 'Escape') {
                      setAddingCity(false);
                      setNewCityName('');
                    }
                  }}
                />
                <button onClick={handleAddCity} className="text-green-400">
                  <Check size={18} />
                </button>
                <button
                  onClick={() => {
                    setAddingCity(false);
                    setNewCityName('');
                  }}
                  className="text-gray-400"
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAddingCity(true)}
                className="w-full flex items-center justify-center gap-2 py-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-blue-400 text-sm"
              >
                <Plus size={18} /> Р”РѕР±Р°РІРёС‚СЊ РіРѕСЂРѕРґ
              </button>
            )}
          </>
        )}

        {/* Direct files вЂ” campus direct (РђСЃС‚Р°РЅР°/РђР»РјР°С‚С‹) AND Republican teams */}
        {isDirect && (
          <>
            {/* Section header with bulk toggle */}
            <div className="flex items-center justify-between pl-1 pr-1">
              <p className="text-xs text-gray-500 uppercase tracking-widest">Р¤Р°Р№Р»С‹</p>
              <BulkFileActions
                bulkMode={bulkMode}
                selectedFiles={selectedFiles}
                totalFiles={files.length}
                onActivate={() => setBulkMode(true)}
                onExit={exitBulkMode}
                onSelectAll={() => setSelectedFiles(new Set(files.map((f) => f.id)))}
                onDeselectAll={() => setSelectedFiles(new Set())}
                onBulkDelete={
                  isAdmin() || hasPermission('can_delete') ? handleBulkDelete : undefined
                }
              />
            </div>

            {files.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto text-gray-600 mb-3" size={40} />
                <p className="text-gray-400 text-sm">Р¤Р°Р№Р»РѕРІ РїРѕРєР° РЅРµС‚</p>
                <p className="text-gray-500 text-xs mt-1">Р—Р°РіСЂСѓР·РёС‚Рµ С„Р°Р№Р» С‡РµСЂРµР· РєРЅРѕРїРєСѓ В«+В»</p>
              </div>
            ) : (
              <div className="space-y-3">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="relative backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4"
                  >
                    {bulkMode && (
                      <BulkFileCheckbox
                        fileId={file.id}
                        selected={selectedFiles.has(file.id)}
                        onToggle={toggleFile}
                      />
                    )}
                    <FilePreview
                      fileName={file.file_name}
                      fileType={file.file_type}
                      fileSize={file.file_size}
                      fileUrl={file.file_url}
                    />
                    {file.description && (
                      <p className="text-xs text-gray-400 mt-2 ml-[62px]">{file.description}</p>
                    )}
                    <p className="text-xs text-gray-500 mt-1 ml-[62px]">
                      Р’РµСЂСЃРёСЏ {file.version} В· {file.created_at.slice(0, 10)}
                    </p>
                    <div className="mt-1 ml-[62px]">
                      {file.user_id === user?.id ? (
                        <span className="text-xs text-green-400 flex items-center gap-1">
                          <User size={11} /> Р—Р°РіСЂСѓР¶РµРЅРѕ РІР°РјРё
                        </span>
                      ) : file.uploader_name ? (
                        <span className="text-xs text-gray-500">РђРІС‚РѕСЂ: {file.uploader_name}</span>
                      ) : null}
                    </div>
                    {!bulkMode && (
                      <div className="flex flex-wrap gap-2 mt-3 ml-[62px]">
                        <ShareToTelegram
                          type="file"
                          title={file.file_name}
                          url={file.file_url}
                          description={file.description}
                          className="px-3 py-1.5 bg-blue-600/20 border border-blue-500/30 rounded-xl text-blue-400 text-xs font-medium"
                        />
                        <button
                          onClick={() => showFileQR(file)}
                          className="px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-gray-400 text-xs font-medium flex items-center gap-1.5"
                        >
                          <QrCode size={14} />
                          QR
                        </button>
                        {file.file_url && (
                          <a
                            href={file.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-blue-400 text-xs font-medium flex items-center gap-1.5"
                          >
                            <ExternalLink size={14} />
                            РћС‚РєСЂС‹С‚СЊ
                          </a>
                        )}
                        {file.telegram_file_id && (
                          <button
                            onClick={() => handleDownloadFile(file)}
                            disabled={downloading === file.id}
                            className="px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-gray-300 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Download size={14} />
                            РЎРєР°С‡Р°С‚СЊ
                          </button>
                        )}
                        <button
                          onClick={() => setVersionModal(file.file_name)}
                          className="px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 text-xs font-medium"
                        >
                          Р’РµСЂСЃРёРё
                        </button>
                        <button
                          disabled={!isAdmin() && !hasPermission('can_delete')}
                          onClick={() => handleDeleteFile(file.id)}
                          title={
                            !hasPermission('can_delete') ? 'рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ' : 'РЈРґР°Р»РёС‚СЊ С„Р°Р№Р»'
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                            isAdmin() || hasPermission('can_delete')
                              ? 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30'
                              : 'bg-gray-600/20 border border-gray-600/30 text-gray-600 cursor-not-allowed'
                          }`}
                        >
                          <Trash2 size={14} />
                          РЈРґР°Р»РёС‚СЊ
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Region-level QR dialog */}
      <Dialog open={showQRCode} onOpenChange={setShowQRCode}>
        <DialogContent className="bg-[#2C2C2E] border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-[#d7d7d7]">QR-РєРѕРґ вЂ” {region?.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {qrCodeUrl && (
              <>
                <img src={qrCodeUrl} alt="QR Code" className="w-64 h-64" />
                <p className="text-sm text-gray-400 text-center">
                  РћС‚СЃРєР°РЅРёСЂСѓР№С‚Рµ РґР»СЏ РїСЂРѕСЃРјРѕС‚СЂР° С„Р°Р№Р»РѕРІ: {region?.name}
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* File-level QR modal */}
      {fileQrModal && (
        <>
          <div
            className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm"
            onClick={() => setFileQrModal(null)}
          />
          <div className="fixed inset-x-6 top-1/2 -translate-y-1/2 z-50 max-w-sm mx-auto">
            <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6 flex flex-col items-center gap-4">
              <div className="flex items-center justify-between w-full">
                <h2 className="text-base font-semibold text-[#d7d7d7]">QR-РєРѕРґ С„Р°Р№Р»Р°</h2>
                <button
                  onClick={() => setFileQrModal(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
                >
                  <X size={16} />
                </button>
              </div>
              <img src={fileQrModal.url} alt="QR Code" className="w-56 h-56 rounded-2xl" />
              <p className="text-xs text-gray-400 text-center">{fileQrModal.name}</p>
            </div>
          </div>
        </>
      )}

      {/* Upload modal */}
      <UploadFileModal
        isOpen={uploadFileOpen}
        onClose={() => setUploadFileOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['files-direct', categoryId] })}
        token={token}
      />

      {/* Version history */}
      <VersionComparison
        fileName={versionModal || ''}
        isOpen={!!versionModal}
        onClose={() => {
          setVersionModal(null);
          queryClient.invalidateQueries({ queryKey: ['files-direct', categoryId] });
        }}
      />
    </div>
  );
}

