import { NextRequest } from 'next/server';
import { verifyToken } from '@/app/api/utils/auth';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    if (!BOT_TOKEN || !CHAT_ID) {
      return Response.json({ error: 'Telegram bot not configured' }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const caption = (formData.get('caption') as string) || '';

    if (!file) {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    // ── 1. Send photo to Telegram channel ──────────────────────────────
    const tgForm = new FormData();
    tgForm.append('chat_id', CHAT_ID);
    tgForm.append('caption', caption);
    tgForm.append(
      'photo',
      new Blob([await file.arrayBuffer()], { type: file.type || 'image/jpeg' }),
      file.name || 'photo.jpg'
    );

    const sendRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body: tgForm,
    });

    const sendData = await sendRes.json();
    if (!sendData.ok) {
      console.error('[upload-photo] sendPhoto error:', sendData);
      return Response.json(
        { error: sendData.description || 'Telegram sendPhoto failed' },
        { status: 500 }
      );
    }

    // Telegram returns multiple sizes — pick the largest
    const photos: { file_id: string; file_size?: number }[] = sendData.result?.photo || [];
    const largest = photos.sort((a, b) => (b.file_size ?? 0) - (a.file_size ?? 0))[0];
    const fileId = largest?.file_id;

    if (!fileId) {
      return Response.json({ error: 'No file_id returned from Telegram' }, { status: 500 });
    }

    // ── 2. Resolve file_id → direct download URL ───────────────────────
    const getFileRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`
    );
    const getFileData = await getFileRes.json();

    if (!getFileData.ok || !getFileData.result?.file_path) {
      console.error('[upload-photo] getFile error:', getFileData);
      return Response.json({ error: 'Could not resolve file URL' }, { status: 500 });
    }

    const filePath: string = getFileData.result.file_path;
    const photoUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

    return Response.json({ success: true, photo_url: photoUrl, file_id: fileId });
  } catch (err) {
    console.error('[upload-photo] Unhandled error:', err);
    return Response.json({ error: 'Failed to upload photo' }, { status: 500 });
  }
}
