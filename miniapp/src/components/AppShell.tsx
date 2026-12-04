'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/contexts/NavigationContext';
import BottomNavigation from '@/components/BottomNavigation';
import DesktopNav from '@/components/DesktopNav';
import { isDesktopApp } from '@/lib/telegram-auth';
import { X } from 'lucide-react';

import AuthPage from '@/components/pages/AuthPage';
import HomePage from '@/components/pages/HomePage';
import CampaignsPage from '@/components/pages/CampaignsPage';
import CampaignDetailPage from '@/components/pages/CampaignDetailPage';
import RegionDetailPage from '@/components/pages/RegionDetailPage';
import CampaignFilesPage from '@/components/pages/CampaignFilesPage';
import CityFilesPage from '@/components/pages/CityFilesPage';
import CityCampaignsPage from '@/components/pages/CityCampaignsPage';
import TasksPage from '@/components/pages/TasksPage';
import ProfilePage from '@/components/pages/ProfilePage';
import AnalyticsPage from '@/components/pages/AnalyticsPage';
import AdminUsersPage from '@/components/pages/AdminUsersPage';
import AdminActivityPage from '@/components/pages/AdminActivityPage';
import ActivistManagementPage from '@/components/pages/ActivistManagementPage';
import ActivistDetailPage from '@/components/pages/ActivistDetailPage';
import CityHRManagersPage from '@/components/pages/CityHRManagersPage';
import CategoryAccessPage from '@/components/pages/CategoryAccessPage';
import EventsPage from '@/components/pages/EventsPage';

const PAGES_WITH_BOTTOM_NAV = new Set([
  'home',
  'campaigns',
  'campaign-detail',
  'region-detail',
  'city-campaigns',
  'city-files',
  'profile',
  'analytics',
  'admin-users',
  'admin-activity',
  'events',
]);

export default function AppShell() {
  const { isAuthenticated, isLoading } = useAuth();
  const { current, navigate } = useNavigation();
  const [mounted, setMounted] = useState(false);
  const [sdkMissing, setSdkMissing] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    setSdkMissing(sessionStorage.getItem('tg_sdk_loaded') === 'false');
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const desktop = isDesktopApp();
    document.documentElement.dataset.desktopApp = desktop ? '1' : '0';
    if (desktop) {
      // reduce top offsets left for hidden fixed headers
      const t = setTimeout(() => {
        document.querySelectorAll<HTMLElement>('[style*="safe-area-inset-top"]').forEach((el) => {
          if (el.classList.contains('desktop-hide-header')) return;
          const s = el.getAttribute('style') || '';
          if (s.includes('paddingTop') || s.includes('padding-top') || s.includes('marginTop') || s.includes('margin-top')) {
            el.style.paddingTop = '16px';
            el.style.marginTop = '0px';
          }
        });
      }, 50);
      return () => clearTimeout(t);
    }
  }, [mounted, current.page]);

  useEffect(() => {
    if (isLoading || !mounted) return;
    if (current.page === 'auth') return;

    const sessionVerified = sessionStorage.getItem('session_verified') === 'true';

    if (!isAuthenticated || !sessionVerified) {
      navigate({ page: 'auth' });
    }
  }, [isAuthenticated, isLoading, current.page, navigate, mounted]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#1c1c1e] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-600 border-t-blue-400 rounded-full" />
      </div>
    );
  }

  const renderPage = () => {
    switch (current.page) {
      case 'auth':
        return <AuthPage />;
      case 'home':
        return <HomePage />;
      case 'campaigns':
        return <CampaignsPage />;
      case 'campaign-detail':
        return <CampaignDetailPage categoryId={current.categoryId} />;
      case 'region-detail':
        return <RegionDetailPage categoryId={current.categoryId} regionId={current.regionId} />;
      case 'campaign-files':
        return (
          <CampaignFilesPage
            categoryId={current.categoryId}
            regionId={current.regionId}
            campaignId={current.campaignId}
          />
        );
      case 'city-campaigns':
        return (
          <CityCampaignsPage
            categoryId={current.categoryId}
            regionId={current.regionId}
            cityId={current.cityId}
          />
        );
      case 'city-files':
        return (
          <CityFilesPage
            _categoryId={current.categoryId}
            regionId={current.regionId}
            cityId={current.cityId}
          />
        );
      case 'tasks':
        return <TasksPage />;
      case 'profile':
        return <ProfilePage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'admin-users':
        return <AdminUsersPage />;
      case 'admin-activity':
        return <AdminActivityPage />;
      case 'activists':
        return <ActivistManagementPage />;
      case 'activist-detail':
        return <ActivistDetailPage activistId={current.activistId} />;
      case 'city-hr-managers':
        return <CityHRManagersPage cityId={current.cityId} />;
      case 'category-access':
        return <CategoryAccessPage />;
      case 'events':
        return <EventsPage />;
      default:
        return <HomePage />;
    }
  };

  const desktop = mounted && isDesktopApp();
  const showBottomNav = !desktop && PAGES_WITH_BOTTOM_NAV.has(current.page);
  const showSideNav = desktop && current.page !== 'auth';

  return (
    <>
      {sdkMissing && !bannerDismissed && !desktop && (
        <div className="fixed top-0 left-0 right-0 z-[200] flex items-center justify-between px-4 py-2 bg-yellow-500/20 border-b border-yellow-500/30 backdrop-blur-sm">
          <p className="text-xs text-yellow-300 flex-1 text-center">
            Откройте через Telegram для полного функционала
          </p>
          <button
            onClick={() => setBannerDismissed(true)}
            className="ml-2 text-yellow-400 hover:text-yellow-200 flex-shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {showSideNav && <DesktopNav />}
      <div className={showSideNav ? 'pt-20 min-h-screen' : ''}>
        {renderPage()}
      </div>
      {showBottomNav && <BottomNavigation />}
    </>
  );
}
