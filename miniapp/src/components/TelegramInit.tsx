'use client';

import { useEffect } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import {
  initTelegramWebApp,
  enableClosingConfirmation,
  disableVerticalSwipes,
  showSettingsButton,
  onEvent,
  cloudStorageGet,
  cloudStorageSet,
  deviceStorageGet,
  deviceStorageSet,
  getTelegramWebApp,
  setBottomBarColor,
  hapticFeedback,
} from '@/lib/telegram-auth';

// Apply Telegram theme CSS vars so the app colors follow tg palette
function applyTelegramTheme() {
  const webApp = getTelegramWebApp();
  if (!webApp) return;
  const p = webApp.themeParams;
  const r = document.documentElement.style;
  if (p.bg_color) r.setProperty('--tg-theme-bg-color', p.bg_color);
  if (p.text_color) r.setProperty('--tg-theme-text-color', p.text_color);
  if (p.hint_color) r.setProperty('--tg-theme-hint-color', p.hint_color);
  if (p.link_color) r.setProperty('--tg-theme-link-color', p.link_color);
  if (p.button_color) r.setProperty('--tg-theme-button-color', p.button_color);
  if (p.button_text_color) r.setProperty('--tg-theme-button-text-color', p.button_text_color);
  if (p.secondary_bg_color) r.setProperty('--tg-theme-secondary-bg-color', p.secondary_bg_color);
  if (p.header_bg_color) r.setProperty('--tg-theme-header-bg-color', p.header_bg_color);
  if (p.accent_text_color) r.setProperty('--tg-theme-accent-text-color', p.accent_text_color);
  if (p.section_bg_color) r.setProperty('--tg-theme-section-bg-color', p.section_bg_color);
  if (p.bottom_bar_bg_color) {
    r.setProperty('--tg-theme-bottom-bar-bg-color', p.bottom_bar_bg_color);
  }
}

export default function TelegramInit() {
  const { navigate, goBack, canGoBack } = useNavigation();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let cancelled = false;

    const setupAfterInit = (webApp: ReturnType<typeof initTelegramWebApp>) => {
      if (!webApp || cancelled) return;
      sessionStorage.setItem('tg_sdk_loaded', 'true');
      sessionStorage.removeItem('tg_sdk_missing');

      applyTelegramTheme();
      disableVerticalSwipes();
      enableClosingConfirmation();

      try {
        setBottomBarColor('#2C2C2E');
      } catch {
        /* ignore */
      }

      showSettingsButton(() => {
        navigate({ page: 'profile' });
      });

      const loadPreferences = async () => {
        const cloudTheme = await cloudStorageGet('app_theme').catch(() => null);
        if (cloudTheme === 'light' || cloudTheme === 'dark') {
          const current = localStorage.getItem('theme');
          if (current !== cloudTheme) {
            localStorage.setItem('theme', cloudTheme);
            document.documentElement.classList.toggle('dark', cloudTheme === 'dark');
          }
          await deviceStorageSet('app_theme_local', cloudTheme).catch(() => {});
        } else {
          const localTheme = await deviceStorageGet('app_theme_local').catch(() => null);
          if (localTheme === 'light' || localTheme === 'dark') {
            const current = localStorage.getItem('theme');
            if (current !== localTheme) {
              localStorage.setItem('theme', localTheme);
              document.documentElement.classList.toggle('dark', localTheme === 'dark');
            }
          }
        }
      };

      loadPreferences();

      const origSet = localStorage.setItem.bind(localStorage);
      localStorage.setItem = (key: string, value: string) => {
        origSet(key, value);
        if (key === 'theme') {
          deviceStorageSet('app_theme_local', value).catch(() => {});
          cloudStorageSet('app_theme', value).catch(() => {});
        }
      };

      const onThemeChanged = () => {
        applyTelegramTheme();
      };
      const onViewportChanged = () => {
        const h = webApp.viewportStableHeight;
        document.documentElement.style.setProperty('--tg-viewport-height', `${h}px`);
      };
      const onActivatedChanged = () => {
        if (!webApp.isActive) return;
        applyTelegramTheme();
      };

      onEvent('themeChanged', onThemeChanged);
      onEvent('viewportChanged', onViewportChanged);
      onEvent('activatedChanged', onActivatedChanged);

      document.documentElement.style.setProperty(
        '--tg-viewport-height',
        `${webApp.viewportStableHeight}px`
      );
    };

    let attempts = 0;
    const MAX_ATTEMPTS = 3;

    const tryInit = () => {
      const webApp = initTelegramWebApp();
      if (webApp) {
        setupAfterInit(webApp);
        return;
      }
      attempts++;
      if (attempts < MAX_ATTEMPTS) {
        setTimeout(tryInit, 500);
      } else {
        if (!cancelled) {
          sessionStorage.setItem('tg_sdk_loaded', 'false');
          sessionStorage.setItem('tg_sdk_missing', 'true');
        }
      }
    };

    tryInit();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  // Re-auth guard on visibility change
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const wasVerified = sessionStorage.getItem('session_verified');
        if (wasVerified === 'true') {
          sessionStorage.removeItem('session_verified');
          navigate({ page: 'auth' });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [navigate]);

  useEffect(() => {
    const webApp = getTelegramWebApp();
    if (!webApp?.BackButton) return;
    const handler = () => {
      hapticFeedback('light');
      goBack();
    };
    webApp.BackButton.onClick(handler);
    return () => {
      webApp.BackButton.offClick(handler);
    };
  }, [goBack]);

  useEffect(() => {
    const webApp = getTelegramWebApp();
    if (!webApp?.BackButton) return;
    if (canGoBack) {
      webApp.BackButton.show();
    } else {
      webApp.BackButton.hide();
    }
  }, [canGoBack]);

  return null;
}
