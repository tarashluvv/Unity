'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Download, TrendingUp, Users, FolderOpen, HardDrive } from 'lucide-react';
import { hapticFeedback, downloadFile as tgDownloadFile } from '@/lib/telegram-auth';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4'];

const tooltipStyle = {
  contentStyle: {
    background: '#1c1c1e',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 12,
    color: '#d7d7d7',
  },
};

function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

export default function AnalyticsPage() {
  const [currentDate, setCurrentDate] = useState('');

  useEffect(() => {
    setCurrentDate(new Date().toISOString().split('T')[0]);
  }, []);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: async () => {
      const res = await fetch('/api/analytics');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.success ? d : null;
    },
  });

  const exportToCSV = async () => {
    if (!analytics || !currentDate) return;
    hapticFeedback('medium');

    const rows = [
      'РћС‚С‡С‘С‚ Р°РЅР°Р»РёС‚РёРєРё',
      `Р’СЃРµРіРѕ С„Р°Р№Р»РѕРІ,${analytics.overallStats.total_files}`,
      `РћР±С‰РёР№ СЂР°Р·РјРµСЂ,${formatBytes(analytics.overallStats.total_size)}`,
      `РЎСЂРµРґРЅРёР№ СЂР°Р·РјРµСЂ,${formatBytes(analytics.overallStats.avg_size)}`,
      `РџРѕР»СЊР·РѕРІР°С‚РµР»РµР№,${analytics.overallStats.total_users}`,
    ];

    const csvContent = rows.join('\n');
    const fileName = `analytics-${currentDate}.csv`;

    // Try Telegram native download first
    const dataUrl = `data:text/csv;base64,${btoa(unescape(encodeURIComponent(csvContent)))}`;
    const accepted = await tgDownloadFile(dataUrl, fileName);
    if (accepted) {
      hapticFeedback('success');
      return;
    }

    // Fallback to browser download
    if (typeof window !== 'undefined') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    hapticFeedback('success');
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
        <div className="w-10 h-10 border-4 border-gray-600 border-t-blue-400 rounded-full" />
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="min-h-screen bg-[#2C2C2E] flex items-center justify-center pb-20">
        <p className="text-gray-400">РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ Р°РЅР°Р»РёС‚РёРєСѓ</p>
      </div>
    );
  }

  const stats = analytics.overallStats;

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-24">
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E]/80 backdrop-blur-md border-b border-gray-700/50 px-4 pb-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 16px)',
        }}
      >
        <div className="flex items-center">
          <div className="flex-1" />
          <h1 className="flex-1 text-xl font-semibold text-center text-[#d7d7d7]">РђРЅР°Р»РёС‚РёРєР°</h1>
          <div className="flex-1 flex justify-end">
            <button
              onClick={exportToCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-xs text-gray-300"
            >
              <Download size={14} /> CSV
            </button>
          </div>
        </div>
      </div>

      <div
        className="px-4 space-y-4"
        style={{
          paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top)) + 72px)',
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              label: 'Р’СЃРµРіРѕ С„Р°Р№Р»РѕРІ',
              value: stats.total_files,
              icon: FolderOpen,
              color: 'text-blue-400',
            },
            {
              label: 'РћР±С‰РёР№ СЂР°Р·РјРµСЂ',
              value: formatBytes(stats.total_size),
              icon: HardDrive,
              color: 'text-purple-400',
            },
            {
              label: 'РџРѕР»СЊР·РѕРІР°С‚РµР»РµР№',
              value: stats.total_users,
              icon: Users,
              color: 'text-pink-400',
            },
            {
              label: 'РЎСЂРµРґРЅРёР№ СЂР°Р·РјРµСЂ',
              value: formatBytes(stats.avg_size),
              icon: TrendingUp,
              color: 'text-green-400',
            },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-3xl p-4" style={glassStyle}>
              <Icon size={20} className={`${color} mb-2`} />
              <div className="text-xl font-bold text-[#d7d7d7]">{value}</div>
              <div className="text-xs text-gray-400 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl p-4" style={glassStyle}>
          <h2 className="text-sm font-semibold text-[#d7d7d7] mb-3">Р—Р°РіСЂСѓР·РєРё РїРѕ РјРµСЃСЏС†Р°Рј</h2>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={[...analytics.uploadsPerMonth].reverse()}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <Tooltip {...tooltipStyle} />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
                name="Р—Р°РіСЂСѓР·РєРё"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-3xl p-4" style={glassStyle}>
          <h2 className="text-sm font-semibold text-[#d7d7d7] mb-3">Р›СѓС‡С€РёРµ Р·Р°РіСЂСѓР·С‡РёРєРё</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={analytics.topContributors.slice(0, 5)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="user_name" tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="upload_count" fill="#8b5cf6" name="Р—Р°РіСЂСѓР·РєРё" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-3xl p-4" style={glassStyle}>
          <h2 className="text-sm font-semibold text-[#d7d7d7] mb-3">РџРѕ РєР°С‚РµРіРѕСЂРёСЏРј</h2>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={analytics.categoryBreakdown}
                cx="50%"
                cy="50%"
                outerRadius={70}
                dataKey="file_count"
              >
                {analytics.categoryBreakdown.map((_: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip {...tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-3xl p-4" style={glassStyle}>
          <h2 className="text-sm font-semibold text-[#d7d7d7] mb-3">РђРєС‚РёРІРЅС‹Рµ СЂРµРіРёРѕРЅС‹</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={analytics.activeRegions.slice(0, 5)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="region_name" tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="file_count" fill="#ec4899" name="Р¤Р°Р№Р»С‹" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-3xl p-4 mb-6" style={glassStyle}>
          <h2 className="text-sm font-semibold text-[#d7d7d7] mb-3">РўРёРїС‹ С„Р°Р№Р»РѕРІ</h2>
          <div className="space-y-2">
            {analytics.fileTypeBreakdown.map((item: any, index: number) => (
              <div
                key={index}
                className="flex items-center justify-between py-2 border-b border-gray-700/30 last:border-0"
              >
                <span className="text-sm text-gray-300">{item.file_type || 'РќРµРёР·РІРµСЃС‚РЅРѕ'}</span>
                <span className="text-sm font-semibold text-[#d7d7d7]">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

