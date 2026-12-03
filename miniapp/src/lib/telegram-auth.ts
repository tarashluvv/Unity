// Telegram Mini App utilities and types

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

export function isTelegramAvailable(): boolean {
  return getTelegramWebApp() !== null;
}

export function initTelegramWebApp() {
  const webApp = getTelegramWebApp();
  if (webApp) {
    webApp.ready();
    webApp.expand();

    // Set theme colors based on Telegram's theme
    if (webApp.themeParams.bg_color) {
      webApp.setBackgroundColor(webApp.themeParams.bg_color);
    }
    if (webApp.themeParams.header_bg_color) {
      webApp.setHeaderColor(webApp.themeParams.header_bg_color);
    }
  }
  return webApp;
}

// ==================== Biometric Authentication ====================

function initBiometricManager(bm: TelegramBiometricManager): Promise<void> {
  return new Promise((resolve, reject) => {
    if (bm.isInited) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      reject(new Error('BiometricManager init timeout'));
    }, 3000);
    bm.init(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function requestBiometricAccess(bm: TelegramBiometricManager, reason: string): Promise<boolean> {
  return new Promise((resolve) => {
    bm.requestAccess({ reason }, (granted) => resolve(granted));
  });
}

function authenticateBiometric(
  bm: TelegramBiometricManager,
  reason: string
): Promise<{ authenticated: boolean; token?: string }> {
  return new Promise((resolve) => {
    bm.authenticate({ reason }, (authenticated, token) => resolve({ authenticated, token }));
  });
}

export type BiometricResult =
  | { success: true; token?: string }
  | { success: false; reason: 'unavailable' | 'access_denied' | 'failed' | 'no_manager' };

export async function authenticateWithBiometric(
  reason: string = 'Подтвердите вход в приложение'
): Promise<BiometricResult> {
  const webApp = getTelegramWebApp();

  if (!webApp?.BiometricManager) {
    return { success: false, reason: 'no_manager' };
  }

  const bm = webApp.BiometricManager;

  // Step 1: init
  try {
    await initBiometricManager(bm);
  } catch {
    return { success: false, reason: 'failed' };
  }

  if (!bm.isBiometricAvailable) {
    return { success: false, reason: 'unavailable' };
  }

  // Step 2: request access if needed
  if (!bm.isAccessGranted) {
    let granted = false;
    try {
      granted = await requestBiometricAccess(bm, reason);
    } catch {
      return { success: false, reason: 'access_denied' };
    }
    if (!granted) {
      return { success: false, reason: 'access_denied' };
    }
  }

  // Step 3: authenticate
  let authenticated = false;
  let token: string | undefined;
  try {
    const result = await authenticateBiometric(bm, reason);
    authenticated = result.authenticated;
    token = result.token;
  } catch {
    return { success: false, reason: 'failed' };
  }

  if (authenticated) {
    return { success: true, token };
  }

  return { success: false, reason: 'failed' };
}

export function getBiometricType(): 'finger' | 'face' | 'unknown' | null {
  const webApp = getTelegramWebApp();
  return webApp?.BiometricManager?.biometricType ?? null;
}

// ==================== Haptic Feedback ====================

export function hapticFeedback(
  type: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning' = 'light'
) {
  const webApp = getTelegramWebApp();
  if (!webApp?.HapticFeedback) return;

  if (['light', 'medium', 'heavy'].includes(type)) {
    webApp.HapticFeedback.impactOccurred(type as 'light' | 'medium' | 'heavy');
  } else {
    webApp.HapticFeedback.notificationOccurred(type as 'error' | 'success' | 'warning');
  }
}

export function hapticSelection() {
  const webApp = getTelegramWebApp();
  webApp?.HapticFeedback?.selectionChanged();
}

// ==================== Cloud Storage ====================

export function cloudStorageSet(key: string, value: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.CloudStorage) {
      resolve(false);
      return;
    }
    webApp.CloudStorage.setItem(key, value, (_error, success) => {
      resolve(success || false);
    });
  });
}

export function cloudStorageGet(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.CloudStorage) {
      resolve(null);
      return;
    }
    webApp.CloudStorage.getItem(key, (_error, value) => {
      resolve(value);
    });
  });
}

export function cloudStorageGetMultiple(keys: string[]): Promise<Record<string, string> | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.CloudStorage) {
      resolve(null);
      return;
    }
    webApp.CloudStorage.getItems(keys, (_error, values) => {
      resolve(values || null);
    });
  });
}

export function cloudStorageRemove(key: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.CloudStorage) {
      resolve(false);
      return;
    }
    webApp.CloudStorage.removeItem(key, (_error, success) => {
      resolve(success || false);
    });
  });
}

export function cloudStorageGetKeys(): Promise<string[]> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.CloudStorage) {
      resolve([]);
      return;
    }
    webApp.CloudStorage.getKeys((_error, keys) => {
      resolve(keys || []);
    });
  });
}

// ==================== Location Manager ====================

export type LocationResult =
  | { success: true; latitude: number; longitude: number; altitude?: number; accuracy?: number }
  | { success: false; reason: 'unavailable' | 'access_denied' | 'failed' | 'no_manager' };

export async function getLocation(): Promise<LocationResult> {
  const webApp = getTelegramWebApp();

  if (!webApp?.LocationManager) {
    return { success: false, reason: 'no_manager' };
  }

  const lm = webApp.LocationManager;

  try {
    // Initialize if not already
    if (!lm.isInited) {
      await new Promise<void>((resolve) => lm.init(() => resolve()));
    }

    if (!lm.isLocationAvailable) {
      return { success: false, reason: 'unavailable' };
    }

    if (!lm.isAccessGranted) {
      return { success: false, reason: 'access_denied' };
    }

    return new Promise((resolve) => {
      lm.getLocation((location) => {
        if (location) {
          resolve({
            success: true,
            latitude: location.latitude,
            longitude: location.longitude,
            altitude: location.altitude,
            accuracy: location.horizontal_accuracy,
          });
        } else {
          resolve({ success: false, reason: 'failed' });
        }
      });
    });
  } catch {
    return { success: false, reason: 'failed' };
  }
}

// ==================== Accelerometer ====================

export function startAccelerometer(refreshRate: number = 1000): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.Accelerometer) {
      resolve(false);
      return;
    }
    webApp.Accelerometer.start({ refresh_rate: refreshRate }, (started) => {
      resolve(started || false);
    });
  });
}

export function stopAccelerometer(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.Accelerometer) {
      resolve(false);
      return;
    }
    webApp.Accelerometer.stop((stopped) => {
      resolve(stopped || false);
    });
  });
}

export function getAccelerometerData(): { x: number; y: number; z: number } | null {
  const webApp = getTelegramWebApp();
  if (!webApp?.Accelerometer?.isStarted) return null;
  return {
    x: webApp.Accelerometer.x,
    y: webApp.Accelerometer.y,
    z: webApp.Accelerometer.z,
  };
}

// ==================== Gyroscope ====================

export function startGyroscope(refreshRate: number = 1000): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.Gyroscope) {
      resolve(false);
      return;
    }
    webApp.Gyroscope.start({ refresh_rate: refreshRate }, (started) => {
      resolve(started || false);
    });
  });
}

export function stopGyroscope(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.Gyroscope) {
      resolve(false);
      return;
    }
    webApp.Gyroscope.stop((stopped) => {
      resolve(stopped || false);
    });
  });
}

export function getGyroscopeData(): { x: number; y: number; z: number } | null {
  const webApp = getTelegramWebApp();
  if (!webApp?.Gyroscope?.isStarted) return null;
  return {
    x: webApp.Gyroscope.x,
    y: webApp.Gyroscope.y,
    z: webApp.Gyroscope.z,
  };
}

// ==================== Device Orientation ====================

export function startDeviceOrientation(
  refreshRate: number = 1000,
  needAbsolute: boolean = false
): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.DeviceOrientation) {
      resolve(false);
      return;
    }
    webApp.DeviceOrientation.start(
      { refresh_rate: refreshRate, need_absolute: needAbsolute },
      (started) => {
        resolve(started || false);
      }
    );
  });
}

export function stopDeviceOrientation(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.DeviceOrientation) {
      resolve(false);
      return;
    }
    webApp.DeviceOrientation.stop((stopped) => {
      resolve(stopped || false);
    });
  });
}

export function getDeviceOrientationData(): {
  alpha: number;
  beta: number;
  gamma: number;
  absolute: boolean;
} | null {
  const webApp = getTelegramWebApp();
  if (!webApp?.DeviceOrientation?.isStarted) return null;
  return {
    alpha: webApp.DeviceOrientation.alpha,
    beta: webApp.DeviceOrientation.beta,
    gamma: webApp.DeviceOrientation.gamma,
    absolute: webApp.DeviceOrientation.absolute,
  };
}

// ==================== Device & Secure Storage ====================

export function deviceStorageSet(key: string, value: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.DeviceStorage) {
      resolve(false);
      return;
    }
    webApp.DeviceStorage.setItem(key, value, (_error, success) => {
      resolve(success || false);
    });
  });
}

export function deviceStorageGet(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.DeviceStorage) {
      resolve(null);
      return;
    }
    webApp.DeviceStorage.getItem(key, (_error, value) => {
      resolve(value);
    });
  });
}

export function secureStorageSet(key: string, value: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.SecureStorage) {
      resolve(false);
      return;
    }
    webApp.SecureStorage.setItem(key, value, (_error, success) => {
      resolve(success || false);
    });
  });
}

export function secureStorageGet(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp?.SecureStorage) {
      resolve(null);
      return;
    }
    webApp.SecureStorage.getItem(key, (_error, value) => {
      resolve(value);
    });
  });
}

// ==================== UI Controls ====================

let _backButtonHandler: (() => void) | null = null;

export function showBackButton(onClick: () => void) {
  const webApp = getTelegramWebApp();
  if (!webApp?.BackButton) return;
  if (_backButtonHandler) {
    webApp.BackButton.offClick(_backButtonHandler);
  }
  _backButtonHandler = onClick;
  webApp.BackButton.onClick(onClick);
  webApp.BackButton.show();
}

export function hideBackButton() {
  const webApp = getTelegramWebApp();
  if (!webApp?.BackButton) return;
  if (_backButtonHandler) {
    webApp.BackButton.offClick(_backButtonHandler);
    _backButtonHandler = null;
  }
  webApp.BackButton.hide();
}

let _mainButtonHandler: (() => void) | null = null;
let _secondaryButtonHandler: (() => void) | null = null;

export function showMainButton(
  text: string,
  onClick: () => void,
  options?: { color?: string; textColor?: string }
) {
  const webApp = getTelegramWebApp();
  if (!webApp?.MainButton) return;

  if (_mainButtonHandler) {
    webApp.MainButton.offClick(_mainButtonHandler);
  }
  _mainButtonHandler = onClick;

  webApp.MainButton.setText(text);
  if (options?.color) webApp.MainButton.color = options.color;
  if (options?.textColor) webApp.MainButton.textColor = options.textColor;
  webApp.MainButton.onClick(onClick);
  webApp.MainButton.show();
  webApp.MainButton.enable();
}

export function hideMainButton() {
  const webApp = getTelegramWebApp();
  if (!webApp?.MainButton) return;
  if (_mainButtonHandler) {
    webApp.MainButton.offClick(_mainButtonHandler);
    _mainButtonHandler = null;
  }
  webApp.MainButton.hide();
}

export function setMainButtonProgress(visible: boolean) {
  const webApp = getTelegramWebApp();
  if (!webApp?.MainButton) return;
  if (visible) {
    webApp.MainButton.showProgress();
  } else {
    webApp.MainButton.hideProgress();
  }
}

export function showSecondaryButton(
  text: string,
  onClick: () => void,
  options?: { color?: string; textColor?: string }
) {
  const webApp = getTelegramWebApp();
  if (!webApp?.SecondaryButton) return;

  if (_secondaryButtonHandler) {
    webApp.SecondaryButton.offClick(_secondaryButtonHandler);
  }
  _secondaryButtonHandler = onClick;

  webApp.SecondaryButton.setText(text);
  if (options?.color) webApp.SecondaryButton.color = options.color;
  if (options?.textColor) webApp.SecondaryButton.textColor = options.textColor;
  webApp.SecondaryButton.onClick(onClick);
  webApp.SecondaryButton.show();
  webApp.SecondaryButton.enable();
}

export function hideSecondaryButton() {
  const webApp = getTelegramWebApp();
  if (!webApp?.SecondaryButton) return;
  if (_secondaryButtonHandler) {
    webApp.SecondaryButton.offClick(_secondaryButtonHandler);
    _secondaryButtonHandler = null;
  }
  webApp.SecondaryButton.hide();
}

export function showSettingsButton(onClick: () => void) {
  const webApp = getTelegramWebApp();
  if (!webApp?.SettingsButton) return;
  webApp.SettingsButton.onClick(onClick);
  webApp.SettingsButton.show();
}

export function hideSettingsButton() {
  const webApp = getTelegramWebApp();
  webApp?.SettingsButton?.hide();
}

// ==================== Popups & Alerts ====================

export function showAlert(message: string): Promise<void> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      alert(message);
      resolve();
      return;
    }
    webApp.showAlert(message, () => resolve());
  });
}

export function showConfirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(confirm(message));
      return;
    }
    webApp.showConfirm(message, (confirmed) => resolve(confirmed));
  });
}

export function showPopup(params: PopupParams): Promise<string | undefined> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      alert(params.message);
      resolve(undefined);
      return;
    }
    webApp.showPopup(params, (buttonId) => resolve(buttonId));
  });
}

// ==================== QR Scanner ====================

export function showQRScanner(text?: string): Promise<string | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(null);
      return;
    }
    webApp.showScanQrPopup({ text }, (scannedText) => {
      if (scannedText) {
        resolve(scannedText);
        return true; // Close popup
      }
      return false;
    });
  });
}

export function closeQRScanner() {
  const webApp = getTelegramWebApp();
  webApp?.closeScanQrPopup();
}

// ==================== Clipboard ====================

export function readClipboard(): Promise<string | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(null);
      return;
    }
    webApp.readTextFromClipboard((text) => resolve(text));
  });
}

export function hideKeyboard() {
  const webApp = getTelegramWebApp();
  webApp?.hideKeyboard();
}

// ==================== Permissions ====================

export function requestWriteAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.requestWriteAccess((granted) => resolve(granted));
  });
}

export function requestContact(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.requestContact((granted) => resolve(granted));
  });
}

export function requestEmojiStatusAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.requestEmojiStatusAccess((granted) => resolve(granted));
  });
}

// ==================== Fullscreen & Orientation ====================

export function requestFullscreen() {
  const webApp = getTelegramWebApp();
  webApp?.requestFullscreen();
}

export function exitFullscreen() {
  const webApp = getTelegramWebApp();
  webApp?.exitFullscreen();
}

export function lockOrientation() {
  const webApp = getTelegramWebApp();
  webApp?.lockOrientation();
}

export function unlockOrientation() {
  const webApp = getTelegramWebApp();
  webApp?.unlockOrientation();
}

// ==================== Home Screen ====================

export function addToHomeScreen() {
  const webApp = getTelegramWebApp();
  webApp?.addToHomeScreen();
}

export function checkHomeScreenStatus(): Promise<'unsupported' | 'unknown' | 'added' | 'missed'> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve('unsupported');
      return;
    }
    webApp.checkHomeScreenStatus((status) => resolve(status));
  });
}

// ==================== Sharing & Links ====================

export function shareToStory(mediaUrl: string, params?: StoryShareParams) {
  const webApp = getTelegramWebApp();
  webApp?.shareToStory(mediaUrl, params);
}

export function shareMessage(msgId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.shareMessage(msgId, (success) => resolve(success));
  });
}

export function setEmojiStatus(emojiId: string, params?: EmojiStatusParams): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.setEmojiStatus(emojiId, params, (success) => resolve(success));
  });
}

export function downloadFile(url: string, fileName: string): Promise<boolean> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(false);
      return;
    }
    webApp.downloadFile({ url, file_name: fileName }, (accepted) => resolve(accepted));
  });
}

export function openLink(url: string, tryInstantView: boolean = false) {
  const webApp = getTelegramWebApp();
  if (!webApp) {
    window.open(url, '_blank');
    return;
  }
  webApp.openLink(url, { try_instant_view: tryInstantView });
}

export function openTelegramLink(url: string) {
  const webApp = getTelegramWebApp();
  webApp?.openTelegramLink(url);
}

export function openInvoice(
  url: string
): Promise<'paid' | 'cancelled' | 'failed' | 'pending' | null> {
  return new Promise((resolve) => {
    const webApp = getTelegramWebApp();
    if (!webApp) {
      resolve(null);
      return;
    }
    webApp.openInvoice(url, (status) => resolve(status));
  });
}

export function switchInlineQuery(
  query: string,
  chatTypes?: Array<'users' | 'bots' | 'groups' | 'channels'>
) {
  const webApp = getTelegramWebApp();
  webApp?.switchInlineQuery(query, chatTypes);
}

export function sendData(data: string) {
  const webApp = getTelegramWebApp();
  webApp?.sendData(data);
}

// ==================== Utility Functions ====================

export function closeApp() {
  const webApp = getTelegramWebApp();
  webApp?.close();
}

export function expandApp() {
  const webApp = getTelegramWebApp();
  webApp?.expand();
}

export function enableClosingConfirmation() {
  const webApp = getTelegramWebApp();
  webApp?.enableClosingConfirmation();
}

export function disableClosingConfirmation() {
  const webApp = getTelegramWebApp();
  webApp?.disableClosingConfirmation();
}

export function enableVerticalSwipes() {
  const webApp = getTelegramWebApp();
  webApp?.enableVerticalSwipes();
}

export function disableVerticalSwipes() {
  const webApp = getTelegramWebApp();
  webApp?.disableVerticalSwipes();
}

export function setHeaderColor(color: string | 'bg_color' | 'secondary_bg_color') {
  const webApp = getTelegramWebApp();
  webApp?.setHeaderColor(color);
}

export function setBackgroundColor(color: string | 'bg_color' | 'secondary_bg_color') {
  const webApp = getTelegramWebApp();
  webApp?.setBackgroundColor(color);
}

export function setBottomBarColor(
  color: string | 'bg_color' | 'secondary_bg_color' | 'bottom_bar_bg_color'
) {
  const webApp = getTelegramWebApp();
  webApp?.setBottomBarColor(color);
}

export function isVersionAtLeast(version: string): boolean {
  const webApp = getTelegramWebApp();
  return webApp?.isVersionAtLeast(version) || false;
}

export function getUserData(): TelegramWebAppUser | null {
  const webApp = getTelegramWebApp();
  return webApp?.initDataUnsafe?.user || null;
}

export function getChatData(): TelegramWebAppChat | null {
  const webApp = getTelegramWebApp();
  return webApp?.initDataUnsafe?.chat || null;
}

export function getStartParam(): string | null {
  const webApp = getTelegramWebApp();
  return webApp?.initDataUnsafe?.start_param || null;
}

export function getThemeParams(): TelegramThemeParams {
  const webApp = getTelegramWebApp();
  return webApp?.themeParams || {};
}

export function getPlatform(): string {
  const webApp = getTelegramWebApp();
  return webApp?.platform || 'unknown';
}

export function getColorScheme(): 'light' | 'dark' {
  const webApp = getTelegramWebApp();
  return webApp?.colorScheme || 'dark';
}

export function getVersion(): string {
  const webApp = getTelegramWebApp();
  return webApp?.version || '0.0';
}

export function isExpanded(): boolean {
  const webApp = getTelegramWebApp();
  return webApp?.isExpanded || false;
}

export function isFullscreen(): boolean {
  const webApp = getTelegramWebApp();
  return webApp?.isFullscreen || false;
}

export function getSafeAreaInset(): SafeAreaInset | null {
  const webApp = getTelegramWebApp();
  return webApp?.safeAreaInset || null;
}

export function getContentSafeAreaInset(): ContentSafeAreaInset | null {
  const webApp = getTelegramWebApp();
  return webApp?.contentSafeAreaInset || null;
}

export function isDesktopApp(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__ || /Tauri/i.test(navigator.userAgent));
}

// ==================== Event Handling ====================

export function onEvent(eventType: TelegramWebAppEvent, handler: (...args: any[]) => void) {
  const webApp = getTelegramWebApp();
  webApp?.onEvent(eventType, handler);
}

export function offEvent(eventType: TelegramWebAppEvent, handler: (...args: any[]) => void) {
  const webApp = getTelegramWebApp();
  webApp?.offEvent(eventType, handler);
}
