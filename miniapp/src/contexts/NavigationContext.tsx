'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

// ─── Page State Types ───────────────────────────────────────────────────────

export type PageState =
  | { page: 'auth' }
  | { page: 'home' }
  | { page: 'campaigns' }
  | { page: 'campaign-detail'; categoryId: number }
  | { page: 'region-detail'; categoryId: number; regionId: number }
  | { page: 'city-campaigns'; categoryId: number; regionId: number; cityId: number }
  | { page: 'campaign-files'; categoryId: number; regionId: number; campaignId: number }
  | { page: 'city-files'; categoryId: number; regionId: number; cityId: number }
  | { page: 'tasks' }
  | { page: 'profile' }
  | { page: 'analytics' }
  | { page: 'admin-users' }
  | { page: 'admin-activity' }
  | { page: 'activists' }
  | { page: 'activist-detail'; activistId: number }
  | { page: 'city-hr-managers'; cityId: number }
  | { page: 'category-access' }
  | { page: 'events' };

interface NavigationContextType {
  current: PageState;
  navigate: (state: PageState) => void;
  goBack: () => void;
  canGoBack: boolean;
}

// ─── URL ↔ State Mapping ────────────────────────────────────────────────────

function stateToPath(state: PageState): string {
  switch (state.page) {
    case 'auth':
      return '/auth';
    case 'home':
      return '/home';
    case 'campaigns':
      return '/campaigns';
    case 'campaign-detail':
      return `/campaigns/${state.categoryId}`;
    case 'region-detail':
      return `/campaigns/${state.categoryId}/region/${state.regionId}`;
    case 'campaign-files':
      return `/campaigns/${state.categoryId}/region/${state.regionId}/campaign/${state.campaignId}`;
    case 'city-files':
      return `/campaigns/${state.categoryId}/region/${state.regionId}/city/${state.cityId}`;
    case 'city-campaigns':
      return `/campaigns/${state.categoryId}/region/${state.regionId}/city/${state.cityId}/campaigns`;
    case 'tasks':
      return '/tasks';
    case 'profile':
      return '/profile';
    case 'analytics':
      return '/analytics';
    case 'admin-users':
      return '/admin/users';
    case 'admin-activity':
      return '/admin/activity';
    case 'activists':
      return '/activists';
    case 'activist-detail':
      return `/activists/${state.activistId}`;
    case 'city-hr-managers':
      return `/cities/${state.cityId}/hr-managers`;
    case 'category-access':
      return '/category-access';
    case 'events':
      return '/events';
  }
}

function pathToState(pathname: string): PageState {
  const p = pathname.replace(/\/$/, '');

  if (p === '/auth') return { page: 'auth' };
  if (p === '/tasks') return { page: 'tasks' };
  if (p === '/profile') return { page: 'profile' };
  if (p === '/analytics') return { page: 'analytics' };
  if (p === '/admin/users') return { page: 'admin-users' };
  if (p === '/admin/activity') return { page: 'admin-activity' };
  if (p === '/campaigns') return { page: 'campaigns' };
  if (p === '/events') return { page: 'events' };

  // /campaigns/:id/region/:regionId/campaign/:campaignId
  const campaignFilesMatch = p.match(/^\/campaigns\/(\d+)\/region\/(\d+)\/campaign\/(\d+)/);
  if (campaignFilesMatch) {
    return {
      page: 'campaign-files',
      categoryId: parseInt(campaignFilesMatch[1]),
      regionId: parseInt(campaignFilesMatch[2]),
      campaignId: parseInt(campaignFilesMatch[3]),
    };
  }

  // /campaigns/:id/region/:regionId/city/:cityId/campaigns  ← must be checked FIRST
  const cityCampaignsMatch = p.match(/^\/campaigns\/(\d+)\/region\/(\d+)\/city\/(\d+)\/campaigns/);
  if (cityCampaignsMatch) {
    return {
      page: 'city-campaigns',
      categoryId: parseInt(cityCampaignsMatch[1]),
      regionId: parseInt(cityCampaignsMatch[2]),
      cityId: parseInt(cityCampaignsMatch[3]),
    };
  }

  // /campaigns/:id/region/:regionId/city/:cityId
  const cityFilesMatch = p.match(/^\/campaigns\/(\d+)\/region\/(\d+)\/city\/(\d+)/);
  if (cityFilesMatch) {
    return {
      page: 'city-files',
      categoryId: parseInt(cityFilesMatch[1]),
      regionId: parseInt(cityFilesMatch[2]),
      cityId: parseInt(cityFilesMatch[3]),
    };
  }

  // /campaigns/:id/region/:regionId
  const regionMatch = p.match(/^\/campaigns\/(\d+)\/region\/(\d+)/);
  if (regionMatch) {
    return {
      page: 'region-detail',
      categoryId: parseInt(regionMatch[1]),
      regionId: parseInt(regionMatch[2]),
    };
  }

  // /campaigns/:id
  const campaignDetailMatch = p.match(/^\/campaigns\/(\d+)/);
  if (campaignDetailMatch) {
    return { page: 'campaign-detail', categoryId: parseInt(campaignDetailMatch[1]) };
  }

  if (p === '' || p === '/' || p === '/home') return { page: 'home' };

  // default → auth
  return { page: 'auth' };
}

// ─── Context ────────────────────────────────────────────────────────────────

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<PageState[]>([]);
  const isPopState = useRef(false);

  // Initialise from current URL on mount
  useEffect(() => {
    const initial = pathToState(window.location.pathname);
    setStack([initial]);
  }, []);

  // Listen to browser back/forward
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const state: PageState = e.state?.navState ?? pathToState(window.location.pathname);
      isPopState.current = true;
      setStack((prev) => {
        // Try to find this state in the existing stack (going back)
        const idx = prev.findIndex((s) => JSON.stringify(s) === JSON.stringify(state));
        if (idx >= 0) return prev.slice(0, idx + 1);
        return [...prev, state];
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((state: PageState) => {
    const path = stateToPath(state);
    window.history.pushState({ navState: state }, '', path);
    setStack((prev) => [...prev, state]);
  }, []);

  const goBack = useCallback(() => {
    window.history.back();
  }, []);

  const current: PageState = stack[stack.length - 1] ?? { page: 'auth' };

  return (
    <NavigationContext.Provider
      value={{
        current,
        navigate,
        goBack,
        canGoBack: stack.length > 1,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used within NavigationProvider');
  return ctx;
}
