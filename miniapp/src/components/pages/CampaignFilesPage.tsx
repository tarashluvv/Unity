'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, ExternalLink, QrCode, X, Download, FileText, Trash2, User } from 'lucide-react';
import FilePreview from '@/components/FilePreview';
import ShareToTelegram from '@/components/ShareToTelegram';
import UploadFileModal from '@/components/UploadFileModal';
import BulkFileActions, { BulkFileCheckbox } from '@/components/BulkFileActions';
import VersionComparison from '@/components/VersionComparison';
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

interface Campaign {
  id: number;
  title: string;
  description: string;
  status: string;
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
  telegram_file_id?: string;
  uploader_name?: string;
  uploader_family_name?: string;
}

export default function CampaignFilesPage({
  categoryId: _categoryId,
  regionId: _regionId,
  campaignId,
}: {
  categoryId: number;
  regionId: number;
  campaignId: number;
}) {
  const { token, user, hasPermission, isAdmin } = useAuth();
  const { goBack } = useNavigation();
  const queryClient = useQueryClient();
  const [qrModal, setQrModal] = useState<{ url: string; name: string } | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [uploadFileOpen, setUploadFileOpen] = useState(false);
  const [versionModal, setVersionModal] = useState<string | null>(null);

  // в”Ђв”Ђ Bulk selection state в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());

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

  // Keep stable ref so native button callback always sees latest state
  const uploadRef = useRef(() => setUploadFileOpen(true));
  const bulkDownloadRef = useRef<() => void>(() => {});

  const canUpload = isAdmin();

  // в”Ђв”Ђ Single source of truth for native MainButton + SecondaryButton в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  useEffect(() => {
    if (uploadFileOpen) return; // UploadFileModal owns the button while open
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
  }, [bulkMode, selectedFiles.size, canUpload, uploadFileOpen]);

  const { data: campaign, isLoading: campLoading } = useQuery<Campaign>({
    queryKey: ['campaign', campaignId],
    queryFn: async () => {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.campaign;
    },
    enabled: !!token,
  });

  const { data: files = [], isLoading: filesLoading } = useQuery<FileItem[]>({
    queryKey: ['campaign-files', campaignId],
    queryFn: async () => {
      const res = await fetch(`/api/files?campaign_id=${campaignId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      return d.files || [];
    },
    enabled: !!token,
  });

    const handleDownload = async (file: FileItem) => {
    if (downloading === file.id) return;
    hapticSelection();
    setDownloading(file.id);
    try {
      if (file.file_url) {
        const accepted = await tgDownloadFile(file.file_url, file.file_name).catch(() => false);
        if (accepted) {
          hapticFeedback('success');
          toast.success('Р¤Р°Р№Р» СЃРєР°С‡Р°РЅ');
          setDownloading(null);
          return;
        }
      }
      if (file.telegram_file_id) {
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
          setDownloading(null);
          return;
        }
      }
      if (file.file_url) {
        window.open(file.file_url, '_blank');
        hapticFeedback('success');
      }
    } catch (e) {
      hapticFeedback('error');
      console.error(e);
      if (file.file_url) window.open(file.file_url, '_blank');
    } finally {
      setDownloading(null);
    }
  };

  // Bulk download: send each selected file to Telegram chat sequentially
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

  // Keep bulkDownloadRef in sync
  useEffect(() => {
    bulkDownloadRef.current = handleBulkDownload;
  });

  const handleBulkDelete = async () => {
    if (selectedFiles.size === 0) return;
    if (!isAdmin()) {
      hapticFeedback('warning');
      toast.error('рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ С„Р°Р№Р»С‹');
      return;
    }
    const confirmed = await showConfirm(
      `РЈРґР°Р»РёС‚СЊ ${selectedFiles.size} С„Р°Р№Р»(РѕРІ)? Р”РµР№СЃС‚РІРёРµ РЅРµР»СЊР·СЏ РѕС‚РјРµРЅРёС‚СЊ.`
    );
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
    queryClient.invalidateQueries({ queryKey: ['campaign-files', campaignId] });
    exitBulkMode();
  };

  const handleDelete = async (fileId: number) => {
    if (!isAdmin()) {
      hapticFeedback('warning');
      toast.error('рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ С„Р°Р№Р»С‹');
      return;
    }
    const confirmed = await showConfirm('РЈРґР°Р»РёС‚СЊ СЌС‚РѕС‚ С„Р°Р№Р»? Р”РµР№СЃС‚РІРёРµ РЅРµР»СЊР·СЏ РѕС‚РјРµРЅРёС‚СЊ.');
    if (!confirmed) return;
    hapticSelection();
    try {
      const res = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        hapticFeedback('success');
        toast.success('Р¤Р°Р№Р» СѓРґР°Р»С‘РЅ');
        queryClient.invalidateQueries({ queryKey: ['campaign-files', campaignId] });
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

  const showFileQR = async (file: FileItem) => {
    hapticSelection();
    try {
      const p = new URLSearchParams({ type: 'file', id: String(file.id) });
      const res = await fetch(`/api/qr-code?${p.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) setQrModal({ url: d.qrUrl, name: file.file_name });
    } catch (e) {
      console.error(e);
    }
  };

  if (campLoading || filesLoading || !campaign) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const latestFiles = files.filter((f) => f.is_latest);
  const oldFiles = files.filter((f) => !f.is_latest);

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <button onClick={goBack} className="w-full flex items-center gap-3 text-left">
          <div className="flex-1 text-center">
            <h1 className="text-xl font-semibold text-[#d7d7d7] leading-tight">{campaign.title}</h1>
            {campaign.description && (
              <p className="text-xs text-gray-400 mt-0.5 truncate">{campaign.description}</p>
            )}
          </div>
        </button>
      </div>

      <div
        className="px-4 pt-6 space-y-5"
        style={{
          marginTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        {latestFiles.length > 0 && (
          <div className="space-y-3">
            {/* Section header with bulk toggle */}
            <div className="flex items-center justify-between pl-1 pr-1">
              <p className="text-xs text-gray-500 uppercase tracking-widest">Р¤Р°Р№Р»С‹</p>
              <BulkFileActions
                bulkMode={bulkMode}
                selectedFiles={selectedFiles}
                totalFiles={latestFiles.length}
                onActivate={() => setBulkMode(true)}
                onExit={exitBulkMode}
                onSelectAll={() => setSelectedFiles(new Set(latestFiles.map((f) => f.id)))}
                onDeselectAll={() => setSelectedFiles(new Set())}
                onBulkDelete={
                  isAdmin() ? handleBulkDelete : undefined
                }
              />
            </div>
            {latestFiles.map((file) => (
              <div
                key={file.id}
                className="relative backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4"
              >
                {/* Bulk selection checkbox */}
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
                  ) : (
                    <span className="text-xs text-gray-500">
                      {file.uploader_name ? `РђРІС‚РѕСЂ: ${file.uploader_name}` : ''}
                    </span>
                  )}
                </div>
                {/* Per-file actions вЂ” hidden in bulk mode */}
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
                        onClick={() => handleDownload(file)}
                        disabled={downloading === file.id}
                        className="px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-gray-300 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Download size={14} />
                        РЎРєР°С‡Р°С‚СЊ
                      </button>
                    )}
                    <button
                      disabled={!isAdmin()}
                      onClick={() => handleDelete(file.id)}
                      title={!hasPermission('can_delete') ? 'рџ”’ РќРµС‚ РїСЂР°РІР° СѓРґР°Р»СЏС‚СЊ' : 'РЈРґР°Р»РёС‚СЊ С„Р°Р№Р»'}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                        isAdmin() ? 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30' : 'bg-gray-600/20 border border-gray-600/30 text-gray-600 cursor-not-allowed'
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

        {oldFiles.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-gray-500 uppercase tracking-widest pl-1 flex items-center gap-1">
              <Clock size={12} /> РСЃС‚РѕСЂРёСЏ РІРµСЂСЃРёР№
            </p>
            {oldFiles.map((file) => (
              <div
                key={file.id}
                className="bg-white/5 border border-gray-700/30 rounded-2xl p-3 flex items-start gap-3"
              >
                <FilePreview
                  fileName={file.file_name}
                  fileType={file.file_type}
                  fileSize={file.file_size}
                  fileUrl={file.file_url}
                  className="flex-1"
                />
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-gray-600">
                    Р’РµСЂСЃРёСЏ {file.version} В· {file.created_at.slice(0, 10)}
                  </p>
                  <div className="flex gap-1.5 mt-1 flex-wrap">
                    <button
                      onClick={() => showFileQR(file)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/10 text-gray-500"
                    >
                      <QrCode size={13} />
                    </button>
                    {file.file_url && (
                      <a
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/10 text-gray-500"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                    {file.telegram_file_id && (
                      <button
                        onClick={() => handleDownload(file)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/10 text-gray-500"
                      >
                        <Download size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => setVersionModal(file.file_name)}
                      className="px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-medium"
                    >
                      Р’РµСЂСЃРёРё
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {files.length === 0 && (
          <div className="text-center py-16">
            <FileText className="mx-auto text-gray-600 mb-3" size={40} />
            <p className="text-gray-400">Р¤Р°Р№Р»РѕРІ РїРѕРєР° РЅРµС‚</p>
            <p className="text-gray-500 text-xs mt-1">Р—Р°РіСЂСѓР·РёС‚Рµ С„Р°Р№Р» С‡РµСЂРµР· РєРЅРѕРїРєСѓ В«+В»</p>
          </div>
        )}
      </div>

      {qrModal && (
        <>
          <div
            className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm"
            onClick={() => setQrModal(null)}
          />
          <div className="fixed inset-x-6 top-1/2 -translate-y-1/2 z-50 max-w-sm mx-auto">
            <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6 flex flex-col items-center gap-4">
              <div className="flex items-center justify-between w-full">
                <h2 className="text-base font-semibold text-[#d7d7d7]">QR-РєРѕРґ С„Р°Р№Р»Р°</h2>
                <button
                  onClick={() => setQrModal(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
                >
                  <X size={16} />
                </button>
              </div>
              <img src={qrModal.url} alt="QR Code" className="w-56 h-56 rounded-2xl" />
              <p className="text-xs text-gray-400 text-center">{qrModal.name}</p>
            </div>
          </div>
        </>
      )}

      <UploadFileModal
        isOpen={uploadFileOpen}
        onClose={() => setUploadFileOpen(false)}
        onSuccess={() =>
          queryClient.invalidateQueries({ queryKey: ['campaign-files', campaignId] })
        }
        token={token}
      />

      <VersionComparison
        fileName={versionModal || ''}
        isOpen={!!versionModal}
        campaignId={campaignId}
        onClose={() => {
          setVersionModal(null);
          queryClient.invalidateQueries({ queryKey: ['campaign-files', campaignId] });
        }}
      />
    </div>
  );
}

