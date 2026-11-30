# Telegram Mini App API Guide

This project includes comprehensive TypeScript utilities for all Telegram Mini App features based on **Bot API 9.6**.

## 📚 Table of Contents

- [Initialization](#initialization)
- [Biometric Authentication](#biometric-authentication)
- [Haptic Feedback](#haptic-feedback)
- [Cloud Storage](#cloud-storage)
- [Location Services](#location-services)
- [Sensors](#sensors)
- [Device & Secure Storage](#device--secure-storage)
- [UI Controls](#ui-controls)
- [Popups & Alerts](#popups--alerts)
- [QR Scanner](#qr-scanner)
- [Clipboard](#clipboard)
- [Permissions](#permissions)
- [Fullscreen & Orientation](#fullscreen--orientation)
- [Home Screen](#home-screen)
- [Sharing & Links](#sharing--links)
- [Events](#events)
- [Utility Functions](#utility-functions)

---

## Initialization

### Basic Setup

The Telegram WebApp script is already included in the HTML head:

```html
<script src="https://telegram.org/js/telegram-web-app.js?63"></script>
```

### Initialize the App

```typescript
import { initTelegramWebApp } from '@/lib/telegram-auth';

const webApp = initTelegramWebApp();
// This automatically calls ready(), expand(), and sets theme colors
```

---

## Biometric Authentication

Authenticate users using Face ID, Touch ID, or other biometric methods.

```typescript
import { authenticateWithBiometric, getBiometricType } from '@/lib/telegram-auth';

// Check what type of biometric is available
const biometricType = getBiometricType(); // 'finger' | 'face' | 'unknown'

// Authenticate
const result = await authenticateWithBiometric('Please authenticate to continue');

if (result.success) {
  console.log('Authenticated!', result.token);
} else {
  console.log('Failed:', result.reason);
  // reason: 'unavailable' | 'access_denied' | 'failed' | 'no_manager'
}
```

---

## Haptic Feedback

Provide tactile feedback to users.

```typescript
import { hapticFeedback, hapticSelection } from '@/lib/telegram-auth';

// Impact feedback
hapticFeedback('light');    // Subtle tap
hapticFeedback('medium');   // Medium impact
hapticFeedback('heavy');    // Strong impact

// Notification feedback
hapticFeedback('success');  // Success vibration
hapticFeedback('error');    // Error vibration
hapticFeedback('warning');  // Warning vibration

// Selection feedback
hapticSelection();          // For UI selections
```

---

## Cloud Storage

Store data in Telegram's cloud (accessible across devices).

```typescript
import { 
  cloudStorageSet, 
  cloudStorageGet, 
  cloudStorageGetMultiple,
  cloudStorageRemove,
  cloudStorageGetKeys 
} from '@/lib/telegram-auth';

// Save data
await cloudStorageSet('theme', 'dark');

// Get data
const theme = await cloudStorageGet('theme');

// Get multiple values
const data = await cloudStorageGetMultiple(['theme', 'language']);
// Returns: { theme: 'dark', language: 'en' }

// Get all keys
const keys = await cloudStorageGetKeys();

// Remove data
await cloudStorageRemove('theme');
```

---

## Location Services

Get user's location (requires permission).

```typescript
import { getLocation } from '@/lib/telegram-auth';

const result = await getLocation();

if (result.success) {
  console.log({
    latitude: result.latitude,
    longitude: result.longitude,
    altitude: result.altitude,
    accuracy: result.accuracy,
  });
} else {
  console.log('Failed:', result.reason);
  // reason: 'unavailable' | 'access_denied' | 'failed' | 'no_manager'
}
```

---

## Sensors

### Accelerometer

```typescript
import { 
  startAccelerometer, 
  stopAccelerometer, 
  getAccelerometerData,
  onEvent 
} from '@/lib/telegram-auth';

// Start with 100ms refresh rate
const started = await startAccelerometer(100);

if (started) {
  // Listen for changes
  onEvent('accelerometerChanged', () => {
    const data = getAccelerometerData();
    console.log(data); // { x, y, z }
  });
}

// Stop when done
await stopAccelerometer();
```

### Gyroscope

```typescript
import { 
  startGyroscope, 
  stopGyroscope, 
  getGyroscopeData 
} from '@/lib/telegram-auth';

await startGyroscope(100);

onEvent('gyroscopeChanged', () => {
  const data = getGyroscopeData();
  console.log(data); // { x, y, z }
});
```

### Device Orientation

```typescript
import { 
  startDeviceOrientation, 
  stopDeviceOrientation, 
  getDeviceOrientationData 
} from '@/lib/telegram-auth';

// Start with 100ms refresh rate, absolute orientation
await startDeviceOrientation(100, true);

onEvent('deviceOrientationChanged', () => {
  const data = getDeviceOrientationData();
  console.log(data); // { alpha, beta, gamma, absolute }
});
```

---

## Device & Secure Storage

### Device Storage (Persistent)

```typescript
import { deviceStorageSet, deviceStorageGet } from '@/lib/telegram-auth';

// Save to device (persists after app closure)
await deviceStorageSet('settings', JSON.stringify({ theme: 'dark' }));

// Read from device
const settings = await deviceStorageGet('settings');
```

### Secure Storage (Encrypted)

```typescript
import { secureStorageSet, secureStorageGet } from '@/lib/telegram-auth';

// Save sensitive data (encrypted)
await secureStorageSet('auth_token', 'secret_token');

// Read sensitive data
const token = await secureStorageGet('auth_token');
```

---

## UI Controls

### Back Button

```typescript
import { showBackButton, hideBackButton } from '@/lib/telegram-auth';

showBackButton(() => {
  console.log('Back clicked');
  // Handle navigation
  hideBackButton();
});
```

### Main Button

```typescript
import { 
  showMainButton, 
  hideMainButton, 
  setMainButtonProgress 
} from '@/lib/telegram-auth';

showMainButton('Continue', async () => {
  // Show loading
  setMainButtonProgress(true);
  
  await performAction();
  
  setMainButtonProgress(false);
}, {
  color: '#3390EC',
  textColor: '#FFFFFF',
});
```

### Secondary Button

```typescript
import { showSecondaryButton, hideSecondaryButton } from '@/lib/telegram-auth';

showSecondaryButton('Skip', () => {
  console.log('Skip clicked');
});
```

### Settings Button

```typescript
import { showSettingsButton, hideSettingsButton } from '@/lib/telegram-auth';

showSettingsButton(() => {
  console.log('Settings clicked');
  // Open settings page
});
```

---

## Popups & Alerts

### Simple Alert

```typescript
import { showAlert } from '@/lib/telegram-auth';

await showAlert('This is a message');
```

### Confirmation Dialog

```typescript
import { showConfirm } from '@/lib/telegram-auth';

const confirmed = await showConfirm('Are you sure?');
if (confirmed) {
  // User clicked OK
}
```

### Custom Popup

```typescript
import { showPopup } from '@/lib/telegram-auth';

const buttonId = await showPopup({
  title: 'Choose an option',
  message: 'What would you like to do?',
  buttons: [
    { id: 'save', type: 'default', text: 'Save' },
    { id: 'delete', type: 'destructive', text: 'Delete' },
    { id: 'cancel', type: 'cancel', text: 'Cancel' },
  ],
});

console.log('User clicked:', buttonId);
```

---

## QR Scanner

```typescript
import { showQRScanner, closeQRScanner } from '@/lib/telegram-auth';

const qrText = await showQRScanner('Scan a QR code');

if (qrText) {
  console.log('Scanned:', qrText);
}

// Close manually if needed
closeQRScanner();
```

---

## Clipboard

```typescript
import { readClipboard, hideKeyboard } from '@/lib/telegram-auth';

// Read clipboard (requires user permission)
const text = await readClipboard();

// Hide on-screen keyboard
hideKeyboard();
```

---

## Permissions

### Write Access (Send Messages)

```typescript
import { requestWriteAccess } from '@/lib/telegram-auth';

const granted = await requestWriteAccess();
if (granted) {
  // Bot can now send messages to user
}
```

### Contact (Phone Number)

```typescript
import { requestContact } from '@/lib/telegram-auth';

const granted = await requestContact();
if (granted) {
  // User shared their phone number
}
```

### Emoji Status Access

```typescript
import { requestEmojiStatusAccess } from '@/lib/telegram-auth';

const granted = await requestEmojiStatusAccess();
if (granted) {
  // Bot can manage user's emoji status
}
```

---

## Fullscreen & Orientation

```typescript
import { 
  requestFullscreen, 
  exitFullscreen,
  lockOrientation,
  unlockOrientation,
  isFullscreen 
} from '@/lib/telegram-auth';

// Toggle fullscreen
if (isFullscreen()) {
  exitFullscreen();
} else {
  requestFullscreen();
}

// Lock orientation (portrait or landscape)
lockOrientation();

// Unlock orientation
unlockOrientation();
```

---

## Home Screen

```typescript
import { addToHomeScreen, checkHomeScreenStatus } from '@/lib/telegram-auth';

// Check if app is already on home screen
const status = await checkHomeScreenStatus();
// Returns: 'unsupported' | 'unknown' | 'added' | 'missed'

if (status === 'missed') {
  // Prompt user to add
  addToHomeScreen();
}

// Listen for success
onEvent('homeScreenAdded', () => {
  console.log('App added to home screen!');
});
```

---

## Sharing & Links

### Share to Story

```typescript
import { shareToStory } from '@/lib/telegram-auth';

shareToStory('https://example.com/image.jpg', {
  text: 'Check this out!',
  widget_link: {
    url: 'https://t.me/mybot/app',
    name: 'Open App',
  },
});
```

### Share Message

```typescript
import { shareMessage } from '@/lib/telegram-auth';

// Requires prepared message ID from bot
const success = await shareMessage('prepared_message_id');
```

### Set Emoji Status

```typescript
import { setEmojiStatus } from '@/lib/telegram-auth';

const success = await setEmojiStatus('emoji_id', { duration: 3600 });
```

### Download File

```typescript
import { downloadFile } from '@/lib/telegram-auth';

const accepted = await downloadFile(
  'https://example.com/file.pdf',
  'document.pdf'
);
```

### Open Links

```typescript
import { 
  openLink, 
  openTelegramLink, 
  switchInlineQuery 
} from '@/lib/telegram-auth';

// Open external link
openLink('https://google.com', true); // true = try instant view

// Open Telegram link
openTelegramLink('https://t.me/durov');

// Switch to inline query
switchInlineQuery('search term', ['users', 'groups']);
```

### Payments

```typescript
import { openInvoice } from '@/lib/telegram-auth';

const status = await openInvoice(invoiceUrl);
// Returns: 'paid' | 'cancelled' | 'failed' | 'pending'

if (status === 'paid') {
  console.log('Payment successful!');
}
```

---

## Events

Listen to various Mini App events:

```typescript
import { onEvent, offEvent } from '@/lib/telegram-auth';

// Theme changed
onEvent('themeChanged', () => {
  console.log('Theme changed');
});

// Viewport changed
onEvent('viewportChanged', () => {
  console.log('Viewport changed');
});

// Main button clicked
onEvent('mainButtonClicked', () => {
  console.log('Main button clicked');
});

// Back button clicked
onEvent('backButtonClicked', () => {
  console.log('Back button clicked');
});

// Settings button clicked
onEvent('settingsButtonClicked', () => {
  console.log('Settings clicked');
});

// Fullscreen changed
onEvent('fullscreenChanged', () => {
  console.log('Fullscreen changed');
});

// Remove event listener
const handler = () => console.log('Event');
onEvent('themeChanged', handler);
offEvent('themeChanged', handler);
```

### Available Events

- `themeChanged`
- `viewportChanged`
- `mainButtonClicked`
- `secondaryButtonClicked`
- `backButtonClicked`
- `settingsButtonClicked`
- `invoiceClosed`
- `popupClosed`
- `qrTextReceived`
- `scanQrPopupClosed`
- `clipboardTextReceived`
- `writeAccessRequested`
- `contactRequested`
- `biometricManagerUpdated`
- `biometricAuthRequested`
- `biometricTokenUpdated`
- `activatedChanged`
- `homeScreenAdded`
- `fullscreenChanged`
- `fullscreenFailed`
- `orientationChanged`
- `accelerometerStarted`
- `accelerometerStopped`
- `accelerometerChanged`
- `accelerometerFailed`
- `deviceOrientationStarted`
- `deviceOrientationStopped`
- `deviceOrientationChanged`
- `deviceOrientationFailed`
- `gyroscopeStarted`
- `gyroscopeStopped`
- `gyroscopeChanged`
- `gyroscopeFailed`
- `locationManagerUpdated`
- `locationRequested`
- `emojiStatusSet`
- `emojiStatusFailed`
- `emojiStatusAccessRequested`
- `fileDownloadRequested`
- `shareMessageFailed`
- `chatRequested`

---

## Utility Functions

### App Control

```typescript
import { 
  closeApp, 
  expandApp,
  enableClosingConfirmation,
  disableClosingConfirmation,
  enableVerticalSwipes,
  disableVerticalSwipes 
} from '@/lib/telegram-auth';

expandApp();                      // Expand to full height
closeApp();                       // Close the Mini App
enableClosingConfirmation();      // Show confirmation on close
disableClosingConfirmation();     // Don't show confirmation
enableVerticalSwipes();           // Enable swipe to close
disableVerticalSwipes();          // Disable swipe to close
```

### Theme & Colors

```typescript
import { 
  setHeaderColor, 
  setBackgroundColor, 
  setBottomBarColor,
  getThemeParams,
  getColorScheme 
} from '@/lib/telegram-auth';

// Set colors
setHeaderColor('#2C2C2E');
setBackgroundColor('bg_color');              // Use theme color
setBottomBarColor('secondary_bg_color');     // Use theme color

// Get theme info
const theme = getThemeParams();
const colorScheme = getColorScheme(); // 'light' | 'dark'
```

### User & Platform Info

```typescript
import { 
  getUserData, 
  getChatData,
  getStartParam,
  getPlatform,
  getVersion,
  isVersionAtLeast 
} from '@/lib/telegram-auth';

// Get user
const user = getUserData();
console.log(user?.id, user?.first_name, user?.username);

// Get chat (if opened in chat context)
const chat = getChatData();

// Get start parameter
const startParam = getStartParam();

// Platform info
const platform = getPlatform(); // 'android' | 'ios' | 'web' | etc.
const version = getVersion();   // e.g. '6.9'

// Check version support
if (isVersionAtLeast('8.0')) {
  // Fullscreen is supported
}
```

### Viewport & Safe Area

```typescript
import { 
  isExpanded,
  isFullscreen,
  getSafeAreaInset,
  getContentSafeAreaInset 
} from '@/lib/telegram-auth';

const expanded = isExpanded();
const fullscreen = isFullscreen();

const safeArea = getSafeAreaInset();
// { top, bottom, left, right }

const contentSafeArea = getContentSafeAreaInset();
// { top, bottom, left, right }
```

---

## Complete Example

```typescript
import { 
  initTelegramWebApp,
  getUserData,
  showMainButton,
  authenticateWithBiometric,
  hapticFeedback,
  cloudStorageSet,
  showAlert,
  onEvent,
} from '@/lib/telegram-auth';

// Initialize
const webApp = initTelegramWebApp();

if (webApp) {
  // Get user info
  const user = getUserData();
  console.log('User:', user?.first_name);
  
  // Setup main button
  showMainButton('Login', async () => {
    // Authenticate
    const result = await authenticateWithBiometric();
    
    if (result.success) {
      hapticFeedback('success');
      
      // Save auth token
      await cloudStorageSet('auth_token', result.token || '');
      
      await showAlert('Login successful!');
    } else {
      hapticFeedback('error');
      await showAlert('Authentication failed');
    }
  });
  
  // Listen for theme changes
  onEvent('themeChanged', () => {
    console.log('Theme changed');
  });
}
```

---

## TypeScript Support

All functions are fully typed. Import types from the global definitions:

```typescript
// Types are available globally
const user: TelegramWebAppUser | null = getUserData();
const theme: TelegramThemeParams = getThemeParams();
```

---

## Demo File

Check `/apps/web/src/lib/telegram-features-demo.ts` for complete usage examples of every feature.

---

## Browser Compatibility

The Telegram WebApp API is only available when running inside the Telegram app. For testing outside Telegram, all functions will gracefully fail or use browser fallbacks where possible.

To check if running in Telegram:

```typescript
import { getTelegramWebApp } from '@/lib/telegram-auth';

const webApp = getTelegramWebApp();
if (webApp) {
  // Running in Telegram
} else {
  // Running in browser
}
```

---

## Resources

- [Official Telegram WebApp Documentation](https://core.telegram.org/bots/webapps)
- [Bot API Documentation](https://core.telegram.org/bots/api)
- TypeScript definitions: `/apps/web/src/types/telegram-webapp.d.ts`
- Utility functions: `/apps/web/src/lib/telegram-auth.ts`
- Usage examples: `/apps/web/src/lib/telegram-features-demo.ts`
