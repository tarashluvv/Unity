'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, Download, Eye, Filter, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  expandApp,
  downloadFile as tgDownloadFile,
  hapticSelection,
  hapticFeedback,
} from '@/lib/telegram-auth';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const { token } = useAuth();
  const [query, setQuery] = useState('');
  const [files, setFiles] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [regions, setRegions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [fileType, setFileType] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setVisible(true);
      setTimeout(() => inputRef.current?.focus(), 300);
      loadFilterOptions();
    } else {
      setVisible(false);
      setQuery('');
      setFiles([]);
      setTotal(0);
      setShowFilters(false);
      setCategoryId('');
      setRegionId('');
      setFileType('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleInputFocus = () => {
    // Expand Telegram WebApp so keyboard doesn't cover the modal
    expandApp();
  };

  async function loadFilterOptions() {
    try {
      const [catRes, regRes] = await Promise.all([
        fetch('/api/categories', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        fetch('/api/regions', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      ]);
      const [catData, regData] = await Promise.all([catRes.json(), regRes.json()]);
      if (catData.success) setCategories(catData.categories || []);
      if (regData.success) setRegions(regData.regions || []);
    } catch (e) {
      console.error(e);
    }
  }

  const handleSearch = useCallback(async () => {
    if (!query.trim() && !categoryId && !regionId && !fileType) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.append('q', query);
      if (fileType) params.append('fileType', fileType);
      if (categoryId) params.append('categoryId', categoryId);
      if (regionId) params.append('regionId', regionId);
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const response = await fetch(`/api/search?${params.toString()}`, { headers });
      const data = await response.json();
      if (data.success) {
        setFiles(data.files || []);
        setTotal(data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [query, fileType, categoryId, regionId, token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2) handleSearch();
    }, 400);
    return () => clearTimeout(timer);
  }, [query, handleSearch]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
    if (e.key === 'Escape') onClose();
  };

  const handleBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  if (!isOpen && !visible) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
        style={{ opacity: visible && isOpen ? 1 : 0, transition: 'opacity 0.25s' }}
        onClick={handleBackdrop}
      />

      {/* Bottom Sheet */}
      <div
        ref={sheetRef}
        className="fixed left-0 right-0 bottom-0 z-50 rounded-t-3xl bg-[#1c1c1e] border-t border-gray-700/60 flex flex-col"
        style={{
          maxHeight: '88vh',
          transform: visible && isOpen ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
          paddingBottom: 'max(env(safe-area-inset-bottom), 16px)',
        }}
      >
        {/* Handle */}
        <div className="flex-shrink-0 pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 bg-gray-600 rounded-full" />
        </div>

        {/* Search Input Row */}
        <div className="flex-shrink-0 px-4 pt-2 pb-3 flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 bg-white/10 border border-gray-600/50 rounded-2xl px-4 py-3">
            <Search size={18} className="text-gray-400 flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={handleInputFocus}
              placeholder="Поиск файлов..."
              className="flex-1 bg-transparent text-[#d7d7d7] placeholder-gray-500 outline-none text-base"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setFiles([]);
                  setTotal(0);
                }}
              >
                <X size={16} className="text-gray-400" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`w-11 h-11 flex items-center justify-center rounded-2xl border transition-colors flex-shrink-0 ${
              showFilters
                ? 'bg-blue-600/20 border-blue-500/50 text-blue-400'
                : 'bg-white/10 border-gray-600/50 text-gray-400'
            }`}
          >
            <Filter size={18} />
          </button>
          <button
            onClick={onClose}
            className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/10 border border-gray-600/50 text-gray-400 flex-shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="flex-shrink-0 px-4 pb-3 grid grid-cols-3 gap-2">
            <select
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
              className="bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-xs text-[#d7d7d7] outline-none"
            >
              <option value="" className="bg-[#2c2c2e]">
                Все типы
              </option>
              <option value="image" className="bg-[#2c2c2e]">
                Изображение
              </option>
              <option value="video" className="bg-[#2c2c2e]">
                Видео
              </option>
              <option value="document" className="bg-[#2c2c2e]">
                Документ
              </option>
              <option value="audio" className="bg-[#2c2c2e]">
                Аудио
              </option>
            </select>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-xs text-[#d7d7d7] outline-none"
            >
              <option value="" className="bg-[#2c2c2e]">
                Все категории
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#2c2c2e]">
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
              className="bg-white/5 border border-gray-600/40 rounded-xl px-3 py-2 text-xs text-[#d7d7d7] outline-none"
            >
              <option value="" className="bg-[#2c2c2e]">
                Все регионы
              </option>
              {regions.map((r) => (
                <option key={r.id} value={r.id} className="bg-[#2c2c2e]">
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Separator */}
        <div className="flex-shrink-0 mx-4 border-t border-gray-700/40" />

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {loading && (
            <div className="flex justify-center py-8">
              <div className="w-7 h-7 border-2 border-gray-600 border-t-blue-400 rounded-full animate-spin" />
            </div>
          )}

          {!loading && total > 0 && (
            <p className="text-xs text-gray-500 mb-2">Найдено: {total} файл(ов)</p>
          )}

          {!loading &&
            files.map((file) => (
              <div
                key={file.id}
                className="backdrop-blur-md bg-white/10 border border-gray-600/40 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#d7d7d7] truncate">
                      {file.file_name}
                    </p>
                    {file.description && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{file.description}</p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-2">
                      {file.uploader_name && (
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <User size={11} />
                          {file.uploader_name}
                        </span>
                      )}
                      {file.file_size && (
                        <span className="text-xs text-gray-500">{formatBytes(file.file_size)}</span>
                      )}
                      {file.category_name && (
                        <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full">
                          {file.category_name}
                        </span>
                      )}
                      {file.region_name && (
                        <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">
                          {file.region_name}
                        </span>
                      )}
                    </div>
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
                        onClick={async () => {
                          hapticSelection();
                          try {
                            // Try native Telegram download first
                            if (file.file_url) {
                              const accepted = await tgDownloadFile(file.file_url, file.file_name);
                              if (accepted) {
                                hapticFeedback('success');
                                return;
                              }
                            }
                            // Fallback: fetch from our download endpoint
                            const res = await fetch('/api/telegram/download', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ fileId: file.telegram_file_id }),
                            });
                            if (!res.ok) throw new Error(`HTTP ${res.status}`);
                            const blob = await res.blob();
                            const url = window.URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = file.file_name;
                            a.click();
                            window.URL.revokeObjectURL(url);
                            hapticFeedback('success');
                          } catch (e) {
                            hapticFeedback('error');
                            console.error(e);
                          }
                        }}
                      >
                        <Download size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

          {!loading && !query && files.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Search size={40} className="text-gray-600" />
              <p className="text-gray-400 text-sm">Введите запрос для поиска файлов</p>
            </div>
          )}

          {!loading && query && files.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <p className="text-gray-400 text-sm">Файлы не найдены</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
