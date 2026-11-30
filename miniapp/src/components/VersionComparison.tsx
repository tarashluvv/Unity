'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Clock, RotateCcw, X, FileText } from 'lucide-react';
import { showConfirm } from '@/lib/telegram-auth';

interface FileVersion {
  id: number;
  file_name: string;
  file_url?: string;
  file_type: string;
  file_size?: number;
  description: string;
  version: number;
  is_latest: boolean;
  created_at: string;
  user_id: number;
}

interface VersionComparisonProps {
  fileName: string;
  isOpen: boolean;
  onClose: () => void;
  campaignId?: number;
  cityId?: number;
}

export default function VersionComparison({
  fileName,
  isOpen,
  onClose,
  campaignId,
  cityId,
}: VersionComparisonProps) {
  const { token, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);

  const { data: versions = [], isLoading } = useQuery<FileVersion[]>({
    queryKey: ['file-versions', fileName, campaignId, cityId],
    queryFn: async () => {
      let url: string;
      if (cityId) {
        url = `/api/files/versions?city_id=${cityId}`;
      } else if (campaignId) {
        url = `/api/files/versions?campaign_id=${campaignId}`;
      } else {
        url = `/api/files/versions?file_name=${encodeURIComponent(fileName)}`;
      }
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      return data.versions || [];
    },
    enabled: !!token && isOpen && (!!fileName || !!campaignId || !!cityId),
  });

  const restoreVersionMutation = useMutation({
    mutationFn: async (fileId: number) => {
      const res = await fetch('/api/files/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
        body: JSON.stringify({ file_id: fileId }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['file-versions', fileName, campaignId, cityId] });
      if (campaignId) queryClient.invalidateQueries({ queryKey: ['campaign-files', campaignId] });
      if (cityId) queryClient.invalidateQueries({ queryKey: ['city-files', cityId] });
      queryClient.invalidateQueries({ queryKey: ['campaign-files'] });
      onClose();
    },
  });

  const handleRestore = async (fileId: number) => {
    // FIX: use Telegram-native confirm dialog instead of browser confirm()
    const confirmed = await showConfirm('Восстановить эту версию файла?');
    if (confirmed) {
      restoreVersionMutation.mutate(fileId);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-2xl mx-auto max-h-[80vh] overflow-hidden">
        <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 flex flex-col max-h-[80vh]">
          <div className="flex items-center justify-between p-4 border-b border-gray-700/50">
            <div>
              <h2 className="text-lg font-semibold text-[#d7d7d7]">История версий</h2>
              <p className="text-xs text-gray-400 mt-0.5">{fileName}</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-gray-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-3">
                {versions.map((version) => (
                  <div
                    key={version.id}
                    className={`p-4 rounded-2xl border ${
                      version.is_latest
                        ? 'bg-blue-600/10 border-blue-500/30'
                        : 'bg-white/5 border-gray-700/30'
                    } ${selectedVersion === version.id ? 'ring-2 ring-blue-500' : ''}`}
                    onClick={() => setSelectedVersion(version.id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1">
                        <FileText
                          className={version.is_latest ? 'text-blue-400' : 'text-gray-400'}
                          size={20}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#d7d7d7]">
                              Версия {version.version}
                            </span>
                            {version.is_latest && (
                              <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] font-semibold rounded-md border border-blue-500/30">
                                ТЕКУЩАЯ
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-1" suppressHydrationWarning>
                            {version.created_at.slice(0, 16).replace('T', ' ')}
                          </p>
                          {version.description && (
                            <p className="text-xs text-gray-300 mt-2">{version.description}</p>
                          )}
                          {version.file_size && (
                            <p className="text-xs text-gray-500 mt-1">
                              {(version.file_size / 1024).toFixed(1)} KB
                            </p>
                          )}
                        </div>
                      </div>
                      {!version.is_latest && isAdmin() && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestore(version.id);
                          }}
                          disabled={restoreVersionMutation.isPending}
                          className="px-3 py-1.5 bg-blue-600/20 border border-blue-500/30 text-blue-400 rounded-xl text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RotateCcw size={12} />
                          Восстановить
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 border-t border-gray-700/50 bg-white/5">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Clock size={14} />
              <span>Всего версий: {versions.length}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
