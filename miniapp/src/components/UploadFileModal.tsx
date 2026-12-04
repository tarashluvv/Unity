'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Upload, FileUp } from 'lucide-react';
import {
  showMainButton,
  hideMainButton,
  setMainButtonProgress,
  showSecondaryButton,
  hideSecondaryButton,
  hapticFeedback,
  isDesktopApp,
} from '@/lib/telegram-auth';

const DIRECT_FILE_REGIONS = ['астана', 'алматы'];

interface UploadFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  token: string | null;
}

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
interface Campaign {
  id: number;
  title: string;
}
interface City {
  id: number;
  name: string;
  region_id: number;
}

export default function UploadFileModal({
  isOpen,
  onClose,
  onSuccess,
  token,
}: UploadFileModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<() => void>(() => {});

  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [cities, setCities] = useState<City[]>([]);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedCampaign, setSelectedCampaign] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  useEffect(() => {
    if (isOpen && token) loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, token]);

  useEffect(() => {
    const cat = categories.find((c) => c.id === parseInt(selectedCategory));
    if (cat?.type === 'campaigns' || cat?.type === 'campus' || cat?.type === 'republican_teams')
      loadRegions(selectedCategory);
    setSelectedRegion('');
    setSelectedCampaign('');
    setSelectedCity('');
    setRegions([]);
    setCampaigns([]);
    setCities([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory]);

  useEffect(() => {
    const cat = categories.find((c) => c.id === parseInt(selectedCategory));
    const reg = regions.find((r) => r.id === parseInt(selectedRegion));
    const isDirect =
      (cat?.type === 'campus' && reg && DIRECT_FILE_REGIONS.includes(reg.name.toLowerCase())) ||
      cat?.type === 'republican_teams';
    if (cat?.type === 'campaigns' && selectedRegion)
      loadCampaigns(selectedCategory, selectedRegion);
    else if (cat?.type === 'campus' && selectedRegion && !isDirect) loadCities(selectedRegion);
    setSelectedCampaign('');
    setSelectedCity('');
    setCampaigns([]);
    setCities([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegion]);

  const loadCategories = async () => {
    try {
      const r = await fetch('/api/categories', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      setCategories(d.categories || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadRegions = async (categoryId: string) => {
    try {
      const r = await fetch(`/api/regions?category_id=${categoryId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await r.json();
      setRegions(d.regions || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadCampaigns = async (categoryId: string, regionId?: string) => {
    try {
      const url = regionId
        ? `/api/campaigns?category_id=${categoryId}&region_id=${regionId}`
        : `/api/campaigns?category_id=${categoryId}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      setCampaigns(d.campaigns || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadCities = async (regionId: string) => {
    try {
      const r = await fetch(`/api/cities?region_id=${regionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await r.json();
      setCities(d.cities || []);
    } catch (e) {
      console.error(e);
    }
  };

  // Drag and drop handlers
  function handleDragEnter(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      setFile(files[0]);
      setError('');
    }
  }

  const doSubmit = async () => {
    if (!file || !selectedCategory) {
      hapticFeedback('error');
      setError('Выберите файл и категорию');
      return;
    }

    const cat = categories.find((c) => c.id === parseInt(selectedCategory));
    const reg = regions.find((r) => r.id === parseInt(selectedRegion));
    const isDirect =
      (cat?.type === 'campus' && reg && DIRECT_FILE_REGIONS.includes(reg.name.toLowerCase())) ||
      cat?.type === 'republican_teams';

    if (cat?.type === 'campaigns' && (!selectedRegion || !selectedCampaign)) {
      hapticFeedback('error');
      setError('Выберите регион и кампанию');
      return;
    }
    if ((cat?.type === 'campus' || cat?.type === 'republican_teams') && !selectedRegion) {
      hapticFeedback('error');
      setError('Выберите регион');
      return;
    }
    if (cat?.type === 'campus' && !isDirect && !selectedCity) {
      hapticFeedback('error');
      setError('Выберите город');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('file_name', file.name);
      formData.append('description', description);
      formData.append('category_id', selectedCategory);
      if (selectedRegion) formData.append('region_id', selectedRegion);
      if (selectedCampaign) formData.append('campaign_id', selectedCampaign);
      if (selectedCity) formData.append('city_id', selectedCity);

      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const response = await fetch('/api/telegram/upload-file', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      const data = await response.json();

      if (!response.ok || !data.success) {
        hapticFeedback('error');
        setError(data.error || 'Не удалось загрузить файл');
        setIsSubmitting(false);
        setUploadProgress(0);
        return;
      }

      hapticFeedback('success');
      setFile(null);
      setDescription('');
      setSelectedCategory('');
      setSelectedRegion('');
      setSelectedCampaign('');
      setSelectedCity('');
      setUploadProgress(0);
      onSuccess();
      onClose();
    } catch (err) {
      console.error('[Upload] Upload error:', err);
      hapticFeedback('error');
      setError('Ошибка сети. Попробуйте снова.');
      setUploadProgress(0);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keep ref pointing to latest doSubmit so native button always invokes current state
  useEffect(() => {
    submitRef.current = doSubmit;
  });

  useEffect(() => {
    if (!isOpen) {
      hideMainButton();
      hideSecondaryButton();
      return;
    }
    showSecondaryButton('Отмена', onClose);
    showMainButton('Загрузить', () => submitRef.current());
    return () => {
      hideMainButton();
      hideSecondaryButton();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    setMainButtonProgress(isSubmitting);
  }, [isSubmitting]);

  if (!isOpen) return null;

  const cat = categories.find((c) => c.id === parseInt(selectedCategory));
  const reg = regions.find((r) => r.id === parseInt(selectedRegion));
  const isDirect =
    (cat?.type === 'campus' && reg && DIRECT_FILE_REGIONS.includes(reg.name.toLowerCase())) ||
    cat?.type === 'republican_teams';
  const showRegions =
    cat?.type === 'campaigns' || cat?.type === 'campus' || cat?.type === 'republican_teams';
  const showCampaigns = cat?.type === 'campaigns' && !!selectedRegion;
  const showCities = cat?.type === 'campus' && !!selectedRegion && !isDirect;
  const busy = isSubmitting;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="fixed inset-x-4 top-[5%] bottom-[5%] z-50 max-w-lg mx-auto overflow-y-auto">
        <div className="bg-[#1c1c1e] rounded-3xl border border-gray-700/50 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-[#d7d7d7]">Загрузить файл</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-gray-400 hover:text-gray-200 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              doSubmit();
            }}
            className="space-y-4"
          >
            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Категория <span className="text-red-400">*</span>
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                disabled={busy}
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
              >
                <option value="" className="bg-[#2c2c2e]">
                  Выберите категорию
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#2c2c2e]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Region */}
            {showRegions && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Регион <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  disabled={busy}
                  className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Выберите регион
                  </option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#2c2c2e]">
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Campaign */}
            {showCampaigns && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Кампания <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedCampaign}
                  onChange={(e) => setSelectedCampaign(e.target.value)}
                  disabled={busy}
                  className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Выберите кампанию
                  </option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#2c2c2e]">
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* City */}
            {showCities && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Город <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  disabled={busy}
                  className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] focus:outline-none focus:border-blue-500/50 transition-colors"
                >
                  <option value="" className="bg-[#2c2c2e]">
                    Выберите город
                  </option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#2c2c2e]">
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* File picker with drag-and-drop */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Файл <span className="text-red-400">*</span>
              </label>
              <input
                type="file"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    setFile(e.target.files[0]);
                    setError('');
                  }
                }}
                className="hidden"
                id="file-input"
                ref={fileInputRef}
                disabled={busy}
              />
              <label
                htmlFor="file-input"
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className={`flex items-center justify-center gap-3 w-full py-8 bg-white/5 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-gray-600/50 hover:bg-white/10'
                }`}
              >
                {file ? (
                  <div className="text-center">
                    <FileUp size={32} className="text-green-400 mx-auto mb-2" />
                    <p className="text-sm text-[#d7d7d7] font-medium">{file.name}</p>
                    <p className="text-xs text-gray-400 mt-1">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <Upload size={32} className="text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-300">
                      {isDragging ? 'Отпустите файл здесь' : 'Нажмите или перетащите файл'}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">PDF, DOC, XLSX, PNG, JPG...</p>
                  </div>
                )}
              </label>
            </div>

            {/* Upload progress bar */}
            {isSubmitting && uploadProgress > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Загрузка...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Описание (необязательно)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Краткое описание файла..."
                rows={2}
                disabled={busy}
                className="w-full px-4 py-3 bg-white/5 border border-gray-600/50 rounded-xl text-[#d7d7d7] placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors resize-none"
              />
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            {isDesktopApp() && (
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={onClose} className="flex-1 py-3 rounded-xl bg-white/10 text-[#d7d7d7] text-sm font-medium">Отмена</button>
                <button type="submit" disabled={busy} className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium disabled:opacity-50">{isSubmitting ? 'Загрузка...' : 'Загрузить'}</button>
              </div>
            )}
          </form>
        </div>
      </div>
    </>
  );
}
