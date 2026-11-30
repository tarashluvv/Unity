// Telegram Mini App TypeScript definitions based on Bot API 9.6

interface TelegramWebAppUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  added_to_attachment_menu?: boolean;
  allows_write_to_pm?: boolean;
  photo_url?: string;
}

interface TelegramWebAppChat {
  id: number;
  type: 'group' | 'supergroup' | 'channel';
  title: string;
  username?: string;
  photo_url?: string;
}

interface TelegramWebAppInitData {
  query_id?: string;
  user?: TelegramWebAppUser;
  receiver?: TelegramWebAppUser;
  chat?: TelegramWebAppChat;
  chat_type?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel';
  chat_instance?: string;
  start_param?: string;
  can_send_after?: number;
  auth_date: number;
  hash: string;
}

interface TelegramThemeParams {
  bg_color?: string;
  text_color?: string;
  hint_color?: string;
  link_color?: string;
  button_color?: string;
  button_text_color?: string;
  secondary_bg_color?: string;
  header_bg_color?: string;
  accent_text_color?: string;
  section_bg_color?: string;
  section_header_text_color?: string;
  subtitle_text_color?: string;
  destructive_text_color?: string;
  bottom_bar_bg_color?: string;
}

interface SafeAreaInset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface ContentSafeAreaInset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface TelegramBackButton {
  isVisible: boolean;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
  show(): void;
  hide(): void;
}

interface TelegramBottomButton {
  type: 'main' | 'secondary';
  text: string;
  color: string;
  textColor: string;
  isVisible: boolean;
  isActive: boolean;
  isProgressVisible: boolean;
  setText(text: string): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
  show(): void;
  hide(): void;
  enable(): void;
  disable(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  setParams(params: {
    text?: string;
    color?: string;
    text_color?: string;
    is_active?: boolean;
    is_visible?: boolean;
  }): void;
}

interface TelegramSettingsButton {
  isVisible: boolean;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
  show(): void;
  hide(): void;
}

interface TelegramHapticFeedback {
  impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
  notificationOccurred(type: 'error' | 'success' | 'warning'): void;
  selectionChanged(): void;
}

interface TelegramCloudStorage {
  setItem(
    key: string,
    value: string,
    callback?: (error: Error | null, success: boolean) => void
  ): void;
  getItem(key: string, callback: (error: Error | null, value: string | null) => void): void;
  getItems(
    keys: string[],
    callback: (error: Error | null, values: Record<string, string>) => void
  ): void;
  removeItem(key: string, callback?: (error: Error | null, success: boolean) => void): void;
  removeItems(keys: string[], callback?: (error: Error | null, success: boolean) => void): void;
  getKeys(callback: (error: Error | null, keys: string[]) => void): void;
}

interface TelegramBiometricManager {
  isInited: boolean;
  isBiometricAvailable: boolean;
  biometricType: 'finger' | 'face' | 'unknown';
  isAccessRequested: boolean;
  isAccessGranted: boolean;
  isBiometricTokenSaved: boolean;
  deviceId: string;
  init(callback?: () => void): void;
  requestAccess(params: { reason?: string }, callback?: (granted: boolean) => void): void;
  authenticate(
    params: { reason?: string },
    callback?: (authenticated: boolean, token?: string) => void
  ): void;
  updateBiometricToken(token: string, callback?: (updated: boolean) => void): void;
  openSettings(): void;
}

interface TelegramAccelerometer {
  isStarted: boolean;
  x: number;
  y: number;
  z: number;
  start(params: { refresh_rate?: number }, callback?: (started: boolean) => void): void;
  stop(callback?: (stopped: boolean) => void): void;
}

interface TelegramDeviceOrientation {
  isStarted: boolean;
  absolute: boolean;
  alpha: number;
  beta: number;
  gamma: number;
  start(
    params: { refresh_rate?: number; need_absolute?: boolean },
    callback?: (started: boolean) => void
  ): void;
  stop(callback?: (stopped: boolean) => void): void;
}

interface TelegramGyroscope {
  isStarted: boolean;
  x: number;
  y: number;
  z: number;
  start(params: { refresh_rate?: number }, callback?: (started: boolean) => void): void;
  stop(callback?: (stopped: boolean) => void): void;
}

interface TelegramLocationManager {
  isInited: boolean;
  isLocationAvailable: boolean;
  isAccessRequested: boolean;
  isAccessGranted: boolean;
  init(callback?: () => void): void;
  getLocation(
    callback: (
      location: {
        latitude: number;
        longitude: number;
        altitude?: number;
        course?: number;
        speed?: number;
        horizontal_accuracy?: number;
        vertical_accuracy?: number;
      } | null
    ) => void
  ): void;
  openSettings(): void;
}

interface TelegramDeviceStorage {
  setItem(
    key: string,
    value: string,
    callback?: (error: Error | null, success: boolean) => void
  ): void;
  getItem(key: string, callback: (error: Error | null, value: string | null) => void): void;
  getItems(
    keys: string[],
    callback: (error: Error | null, values: Record<string, string>) => void
  ): void;
  removeItem(key: string, callback?: (error: Error | null, success: boolean) => void): void;
  removeItems(keys: string[], callback?: (error: Error | null, success: boolean) => void): void;
  getKeys(callback: (error: Error | null, keys: string[]) => void): void;
}

interface TelegramSecureStorage {
  setItem(
    key: string,
    value: string,
    callback?: (error: Error | null, success: boolean) => void
  ): void;
  getItem(key: string, callback: (error: Error | null, value: string | null) => void): void;
  getItems(
    keys: string[],
    callback: (error: Error | null, values: Record<string, string>) => void
  ): void;
  removeItem(key: string, callback?: (error: Error | null, success: boolean) => void): void;
  removeItems(keys: string[], callback?: (error: Error | null, success: boolean) => void): void;
  getKeys(callback: (error: Error | null, keys: string[]) => void): void;
}

interface PopupParams {
  title?: string;
  message: string;
  buttons?: Array<{
    id?: string;
    type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
    text?: string;
  }>;
}

interface ScanQrPopupParams {
  text?: string;
}

interface StoryShareParams {
  text?: string;
  widget_link?: {
    url: string;
    name?: string;
  };
}

interface EmojiStatusParams {
  duration?: number;
}

interface DownloadFileParams {
  url: string;
  file_name: string;
}

type TelegramWebAppEvent =
  | 'themeChanged'
  | 'viewportChanged'
  | 'mainButtonClicked'
  | 'secondaryButtonClicked'
  | 'backButtonClicked'
  | 'settingsButtonClicked'
  | 'invoiceClosed'
  | 'popupClosed'
  | 'qrTextReceived'
  | 'scanQrPopupClosed'
  | 'clipboardTextReceived'
  | 'writeAccessRequested'
  | 'contactRequested'
  | 'biometricManagerUpdated'
  | 'biometricAuthRequested'
  | 'biometricTokenUpdated'
  | 'activatedChanged'
  | 'homeScreenAdded'
  | 'fullscreenChanged'
  | 'fullscreenFailed'
  | 'orientationChanged'
  | 'accelerometerStarted'
  | 'accelerometerStopped'
  | 'accelerometerChanged'
  | 'accelerometerFailed'
  | 'deviceOrientationStarted'
  | 'deviceOrientationStopped'
  | 'deviceOrientationChanged'
  | 'deviceOrientationFailed'
  | 'gyroscopeStarted'
  | 'gyroscopeStopped'
  | 'gyroscopeChanged'
  | 'gyroscopeFailed'
  | 'locationManagerUpdated'
  | 'locationRequested'
  | 'emojiStatusSet'
  | 'emojiStatusFailed'
  | 'emojiStatusAccessRequested'
  | 'fileDownloadRequested'
  | 'shareMessageFailed'
  | 'chatRequested';

interface TelegramWebApp {
  initData: string;
  initDataUnsafe: TelegramWebAppInitData;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: TelegramThemeParams;
  isActive: boolean;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  headerColor: string;
  backgroundColor: string;
  bottomBarColor: string;
  isClosingConfirmationEnabled: boolean;
  isVerticalSwipesEnabled: boolean;
  isFullscreen: boolean;
  isOrientationLocked: boolean;
  safeAreaInset: SafeAreaInset;
  contentSafeAreaInset: ContentSafeAreaInset;
  BackButton: TelegramBackButton;
  MainButton: TelegramBottomButton;
  SecondaryButton: TelegramBottomButton;
  SettingsButton: TelegramSettingsButton;
  HapticFeedback: TelegramHapticFeedback;
  CloudStorage: TelegramCloudStorage;
  BiometricManager: TelegramBiometricManager;
  Accelerometer: TelegramAccelerometer;
  DeviceOrientation: TelegramDeviceOrientation;
  Gyroscope: TelegramGyroscope;
  LocationManager: TelegramLocationManager;
  DeviceStorage: TelegramDeviceStorage;
  SecureStorage: TelegramSecureStorage;

  // Methods
  isVersionAtLeast(version: string): boolean;
  setHeaderColor(color: string | 'bg_color' | 'secondary_bg_color'): void;
  setBackgroundColor(color: string | 'bg_color' | 'secondary_bg_color'): void;
  setBottomBarColor(
    color: string | 'bg_color' | 'secondary_bg_color' | 'bottom_bar_bg_color'
  ): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  enableVerticalSwipes(): void;
  disableVerticalSwipes(): void;
  requestFullscreen(): void;
  exitFullscreen(): void;
  lockOrientation(): void;
  unlockOrientation(): void;
  addToHomeScreen(): void;
  checkHomeScreenStatus(
    callback?: (status: 'unsupported' | 'unknown' | 'added' | 'missed') => void
  ): void;
  onEvent(eventType: TelegramWebAppEvent, eventHandler: (...args: any[]) => void): void;
  offEvent(eventType: TelegramWebAppEvent, eventHandler: (...args: any[]) => void): void;
  sendData(data: string): void;
  switchInlineQuery(
    query: string,
    choose_chat_types?: Array<'users' | 'bots' | 'groups' | 'channels'>
  ): void;
  openLink(url: string, options?: { try_instant_view?: boolean }): void;
  openTelegramLink(url: string): void;
  openInvoice(
    url: string,
    callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void
  ): void;
  shareToStory(media_url: string, params?: StoryShareParams): void;
  shareMessage(msg_id: string, callback?: (success: boolean) => void): void;
  setEmojiStatus(
    custom_emoji_id: string,
    params?: EmojiStatusParams,
    callback?: (success: boolean) => void
  ): void;
  requestEmojiStatusAccess(callback?: (granted: boolean) => void): void;
  downloadFile(params: DownloadFileParams, callback?: (accepted: boolean) => void): void;
  hideKeyboard(): void;
  showPopup(params: PopupParams, callback?: (button_id?: string) => void): void;
  showAlert(message: string, callback?: () => void): void;
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void;
  showScanQrPopup(params?: ScanQrPopupParams, callback?: (text: string) => boolean): void;
  closeScanQrPopup(): void;
  readTextFromClipboard(callback?: (text: string) => void): void;
  requestWriteAccess(callback?: (granted: boolean) => void): void;
  requestContact(callback?: (granted: boolean) => void): void;
  requestChat(req_id: string, callback?: (success: boolean) => void): void;
  ready(): void;
  expand(): void;
  close(): void;
}

interface Window {
  Telegram?: {
    WebApp: TelegramWebApp;
  };
}
