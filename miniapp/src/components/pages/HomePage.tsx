"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigation } from "@/contexts/NavigationContext";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  FolderOpen,
  Shield,
  Download,
  Eye,
  MapPin,
  HomeIcon,
  Users,
  CalendarDays,
} from "lucide-react";
import {
  hapticFeedback,
  hapticSelection,
  getUserData,
  checkHomeScreenStatus,
  addToHomeScreen,
  downloadFile as tgDownloadFile,
} from "@/lib/telegram-auth";

interface Stats {
  activeTasks: number;
  completedTasks: number;
  campaigns: number;
  urgentTasks: number;
}

export default function HomePage() {
  const { user, token, isAdmin, isRegionalManager } = useAuth();
  const { navigate } = useNavigation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [homeScreenStatus, setHomeScreenStatus] = useState<
    "unsupported" | "unknown" | "added" | "missed"
  >("unknown");

  // Check home screen install status
  useEffect(() => {
    checkHomeScreenStatus().then(setHomeScreenStatus);
  }, []);

  const { data: statsData, isLoading: isLoadingStats } = useQuery<Stats>({
    queryKey: ["stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      return d.stats;
    },
    enabled: !!token,
  });

  const { data: regionData } = useQuery({
    queryKey: ["assigned-region", user?.assigned_region_id],
    queryFn: async () => {
      if (!user?.assigned_region_id) return null;
      const res = await fetch(`/api/regions/${user.assigned_region_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      return data.region || null;
    },
    enabled: isRegionalManager() && !!user?.assigned_region_id && !!token,
  });

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchQuery.trim() || searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      if (!token) return;
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(searchQuery)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const data = await res.json();
        if (data.success) setSearchResults(data.files || []);
      } catch (e) {
        console.error("Search failed:", e);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, token]);

  const handleDownload = async (file: any) => {
    hapticSelection();
    // Try native Telegram download first
    if (file.file_url) {
      const accepted = await tgDownloadFile(file.file_url, file.file_name);
      if (accepted) {
        hapticFeedback("success");
        return;
      }
    }
    if (!file.telegram_file_id) return;
    try {
      const tgUser = getUserData();
      const chatId = tgUser?.id;
      if (chatId) {
        await fetch("/api/telegram/send-file", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token || ""}`,
          },
          body: JSON.stringify({
            chatId,
            fileId: file.telegram_file_id,
            fileName: file.file_name,
          }),
        });
        hapticFeedback("success");
      }
    } catch (e) {
      hapticFeedback("error");
      console.error(e);
    }
  };

  const glassStyle = {
    background: "rgba(180, 180, 185, 0.55)",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    boxShadow: "0 4px 24px rgba(0,0,0,0.25)",
    borderTop: "1px solid rgba(255,255,255,0.38)",
    borderBottom: "1px solid rgba(255,255,255,0.38)",
  };

  return (
    <div className="min-h-screen bg-[#2C2C2E] pb-20">
      {/* Header */}
      <div
        className="desktop-hide-header fixed top-0 left-0 w-full z-50 bg-[#2C2C2E] border-b border-gray-200 px-4 py-4"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 16px)" }}
      >
        <h1 className="text-2xl text-center font-semibold text-[#d7d7d7] tracking-tight">
          Р“Р»Р°РІРЅР°СЏ
        </h1>
        {user && (
          <p className="text-sm text-center text-[#d7d7d7] mt-1">
            Р”РѕР±СЂРѕ РїРѕР¶Р°Р»РѕРІР°С‚СЊ, {user.name}
          </p>
        )}

        <div className="mt-4">
          <div
            className="flex items-center gap-2 px-4 py-3 rounded-[24px]"
            style={glassStyle}
          >
            <Search size={18} className="text-white/70 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="РџРѕРёСЃРє С„Р°Р№Р»РѕРІ..."
              className="flex-1 bg-transparent text-white placeholder-white/50 outline-none text-sm"
            />
          </div>

          {searchResults.length > 0 && (
            <div className="mt-2 space-y-2 max-h-[40vh] overflow-y-auto">
              {searchResults.map((file) => (
                <div
                  key={file.id}
                  className="rounded-2xl p-3 flex items-start gap-3"
                  style={glassStyle}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {file.file_name}
                    </p>
                    {file.description && (
                      <p className="text-xs text-white/70 mt-0.5 truncate">
                        {file.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    {file.file_url && (
                      <a
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => hapticSelection()}
                        className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/10 text-white"
                      >
                        <Eye size={15} />
                      </a>
                    )}
                    {file.telegram_file_id && (
                      <button
                        className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/10 text-white"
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
        </div>
      </div>

      {/* Quick Access */}
      <div
        className="px-4 py-6"
        style={{ marginTop: "calc(env(safe-area-inset-top) + 180px)" }}
      >
        {/* Regional manager banner */}
        {isRegionalManager() && regionData && (
          <div className="mb-4 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center gap-3 px-4 py-3">
            <MapPin size={20} className="text-purple-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-purple-300">
                Р’Р°С€ СЂРµРіРёРѕРЅ: {regionData.name}
              </p>
              <p className="text-xs text-purple-400/70">
                Р’С‹ РІРёРґРёС‚Рµ С‚РѕР»СЊРєРѕ С„Р°Р№Р»С‹ СЃРІРѕРµРіРѕ СЂРµРіРёРѕРЅР°
              </p>
            </div>
          </div>
        )}

        <h2 className="text-lg font-semibold text-[#d7d7d7] mb-4">
          Р‘С‹СЃС‚СЂС‹Р№ РґРѕСЃС‚СѓРї
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              hapticSelection();
              navigate({ page: "campaigns" });
            }}
            className="rounded-3xl p-4 flex flex-col items-center gap-2 hover:opacity-80 transition-all"
            style={glassStyle}
          >
            <FolderOpen size={24} className="text-green-400" />
            <span className="text-xs text-[#d7d7d7] text-center">
              Р¤Р°Р№Р»С‹
            </span>
          </button>

          {/* Activists button - visible to admin and hr_manager */}
          {(isAdmin() || user?.role === "hr_manager") && (
            <button
              onClick={() => {
                hapticSelection();
                navigate({ page: "activists" });
              }}
              className="rounded-3xl p-4 flex flex-col items-center gap-2 hover:opacity-80 transition-all"
              style={glassStyle}
            >
              <Users size={24} className="text-purple-400" />
              <span className="text-xs text-[#d7d7d7] text-center">
                РђРєС‚РёРІРёСЃС‚С‹
              </span>
            </button>
          )}

          {/* Events button - admin and hr_manager */}
          {(isAdmin() || user?.role === "hr_manager") && (
            <button
              onClick={() => {
                hapticSelection();
                navigate({ page: "events" });
              }}
              className="rounded-3xl p-4 flex flex-col items-center gap-2 hover:opacity-80 transition-all"
              style={glassStyle}
            >
              <CalendarDays size={24} className="text-orange-400" />
              <span className="text-xs text-[#d7d7d7] text-center">
                РњРµСЂРѕРїСЂРёСЏС‚РёСЏ
              </span>
            </button>
          )}

          {/* Only show admin button for admin users */}
          {isAdmin() && (
            <button
              onClick={() => {
                hapticSelection();
                navigate({ page: "admin-users" });
              }}
              className="rounded-3xl p-4 flex flex-col items-center gap-2 hover:opacity-80 transition-all"
              style={glassStyle}
            >
              <Shield size={24} className="text-red-400" />
              <span className="text-xs text-[#d7d7d7] text-center">РђРґРјРёРЅ</span>
            </button>
          )}

          {homeScreenStatus === "missed" && (
            <button
              onClick={() => {
                hapticFeedback("medium");
                addToHomeScreen();
              }}
              className="rounded-3xl p-4 flex flex-col items-center gap-2 hover:opacity-80 transition-all"
              style={glassStyle}
            >
              <HomeIcon size={24} className="text-blue-400" />
              <span className="text-xs text-[#d7d7d7] text-center">
                РќР° СЌРєСЂР°РЅ
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="px-4 py-6">
        <h2 className="text-lg font-semibold text-[#d7d7d7] mb-4">
          РЎС‚Р°С‚РёСЃС‚РёРєР°
        </h2>
        {isLoadingStats ? (
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-4 border-gray-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "РђРєС‚РёРІРЅС‹С… Р·Р°РґР°С‡", value: statsData?.activeTasks ?? 0 },
              { label: "РљР°РјРїР°РЅРёРё", value: statsData?.campaigns ?? 0 },
              { label: "Р’С‹РїРѕР»РЅРµРЅРѕ", value: statsData?.completedTasks ?? 0 },
              { label: "РЎСЂРѕС‡РЅС‹Рµ", value: statsData?.urgentTasks ?? 0 },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-3xl p-4"
                style={glassStyle}
              >
                <div className="text-3xl font-semibold text-[#d7d7d7] mb-1">
                  {stat.value}
                </div>
                <div className="text-xs text-[#d7d7d7]">{stat.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
