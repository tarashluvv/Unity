# New Features Documentation

This document describes all the new features added to the Unity Telegram Mini App.

## 1. Dark/Light Theme Toggle ✅

**Location:** Profile Page → Security Section

**How to use:**
- Navigate to Profile page
- Find "Тема оформления" button in Security section
- Click to toggle between dark and light themes
- Theme preference is saved in localStorage

**Technical details:**
- Theme is applied via `.dark` class on `<html>` element
- CSS variables defined in `global.css` automatically switch
- No flash of unstyled content (FOUC) thanks to inline script in layout

---

## 2. File Preview with Inline Images & Badges ✅

**Location:** Campaign Files Page

**Features:**
- **Inline image thumbnails** for image files (JPG, PNG, GIF, WEBP)
- **File type badges** (PDF, IMG, XLSX, DOCX, etc.)
- **File size display** before download
- **Smart icons** based on file type

**Component:** `FilePreview.tsx`

**Usage:**
```tsx
<FilePreview 
  fileName="document.pdf"
  fileType="application/pdf"
  fileSize={1024000}
  fileUrl="https://..."
/>
```

---

## 3. Share to Telegram ✅

**Location:** Campaign Files Page (each file)

**How to use:**
- Click "Поделиться" button on any file
- File details are copied to clipboard or shared via Telegram Web App API
- Works for files, campaigns, and tasks

**Component:** `ShareToTelegram.tsx`

**Usage:**
```tsx
<ShareToTelegram
  type="file"
  title="My Document.pdf"
  url="https://..."
  description="Important file"
/>
```

---

## 4. Telegram Push Notifications ✅

**Notification types:**
- ✅ Task assigned
- ⏰ Task deadline reminder
- 📁 File uploaded
- 🔐 Role changed
- 📢 Campaign updated

**API Endpoints:**
- `/api/telegram/notify` - Send generic notification
- `/api/tasks/notify` - Send task-specific notification

**Helper functions:** `lib/telegram-notifications.ts`

**Example:**
```ts
import { sendTaskDeadlineNotification } from '@/lib/telegram-notifications';

await sendTaskDeadlineNotification(
  chatId,
  'Complete report',
  '2024-12-31'
);
```

---

## 5. File Comments (Threaded) ✅

**Location:** Campaign Files Page (expandable section)

**Features:**
- Threaded comments (replies)
- @mentions support
- Telegram notifications for mentions
- User avatars
- Real-time updates via React Query

**Database table:** `file_comments`

**Component:** `FileComments.tsx`

**API:** `/api/comments`

---

## 6. Version Comparison & Restore ✅

**Location:** Campaign Files Page → Version History

**Features:**
- View all versions of a file
- Side-by-side version timeline
- Restore any previous version
- Version metadata (size, date, description)

**Component:** `VersionComparison.tsx`

**API:** `/api/files/versions`

**How to use:**
1. Click "История версий" on a file
2. Browse all versions
3. Click "Восстановить" to restore an old version

---

## 7. Bulk File Operations ✅

**Location:** Campaign Files Page

**Features:**
- Multi-select files with checkboxes
- Bulk download
- Bulk delete (admin only)
- Select all / Deselect all

**Component:** `BulkFileActions.tsx`

**How to use:**
1. Click "Выбрать" button
2. Tap files to select
3. Use bottom toolbar to download or delete

---

## 8. QR Code Scanner ✅

**Location:** Accessible via floating action button

**Features:**
- Camera-based QR scanning
- Upload QR image from gallery
- Auto-detect and navigate to scanned content

**Component:** `QRScanner.tsx`

**How to use:**
1. Click QR scanner button
2. Point camera at QR code OR upload image
3. App automatically opens scanned file/campaign

**Note:** Requires camera permissions

---

## 9. Offline Mode with Sync Queue ✅

**Features:**
- Cache data in IndexedDB
- Queue uploads while offline
- Auto-sync when connection restored
- Offline indicator banner

**Components:**
- `OfflineBanner.tsx` - Shows offline status
- `lib/offline-sync.ts` - Sync engine

**How it works:**
1. Data is cached automatically when fetched
2. Uploads are queued when offline
3. Queue syncs automatically when online
4. Banner shows connection status

**API:**
```ts
import { offlineSync } from '@/lib/offline-sync';

// Cache data
await offlineSync.setCache('campaigns', data, 5 * 60 * 1000); // 5 min TTL

// Get cached data
const cached = await offlineSync.getCache('campaigns');

// Queue upload
await offlineSync.addToQueue('/api/files', 'POST', fileData);
```

---

## 10. Biometric Lock (Auto-lock) ✅

**Location:** Profile Page → Security Settings

**Features:**
- Auto-lock after inactivity (default 5 minutes)
- Lock when app goes to background
- Biometric unlock (if available)
- Protect sensitive actions (delete, role changes)

**Components:**
- `BiometricLock.tsx` - Lock screen UI
- `hooks/useBiometricLock.ts` - Lock logic

**Usage:**
```tsx
import { useBiometricLock } from '@/hooks/useBiometricLock';
import BiometricLock from '@/components/BiometricLock';

function MyPage() {
  const { isLocked, unlock } = useBiometricLock({
    autoLockTimeout: 5 * 60 * 1000, // 5 minutes
    enabled: true,
  });

  return (
    <>
      <BiometricLock 
        isLocked={isLocked} 
        onUnlock={unlock}
        reason="Требуется аутентификация"
      />
      {/* Your page content */}
    </>
  );
}
```

---

## Database Changes

### New Tables:
- `file_comments` - Stores file comments with threading support

### Modified Tables:
- `files` - Added `file_size` column (BIGINT)

---

## Environment Variables

No new environment variables required. All features use existing:
- `TELEGRAM_BOT_TOKEN` - For push notifications
- `DATABASE_URL` - For comments and version tracking

---

## Next Steps

To integrate these features into your pages:

1. **Add theme toggle** - Already in ProfilePage
2. **Use FilePreview** - Replace FileText icons in file lists
3. **Add ShareToTelegram** - Add to file/campaign/task cards
4. **Enable comments** - Add FileComments component to file detail views
5. **Add version history** - Add VersionComparison modal trigger
6. **Enable bulk actions** - Add BulkFileActions to file lists
7. **Add QR scanner** - Add floating button with QRScanner modal
8. **Enable offline mode** - Wrap fetch calls with offlineSync
9. **Add biometric lock** - Use useBiometricLock hook in sensitive pages

---

## Testing Checklist

- [ ] Theme toggle works and persists
- [ ] File previews show images inline
- [ ] Share to Telegram copies text
- [ ] Telegram notifications arrive
- [ ] Comments post and display
- [ ] Version restore works
- [ ] Bulk download works
- [ ] QR scanner opens camera
- [ ] Offline banner appears when offline
- [ ] Auto-lock triggers after inactivity

---

## Support

For issues or questions, check:
- Component source code in `/apps/web/src/components/`
- API routes in `/apps/web/src/app/api/`
- Database schema in database migration files
