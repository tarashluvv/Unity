import { NextRequest } from 'next/server';
import { requireAuth, isAuthResponse } from '@/app/api/utils/auth';

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const body = await request.json();
    const { fileId } = body;

    if (!fileId) {
      return Response.json({ error: 'File ID is required' }, { status: 400 });
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      return Response.json({ error: 'Telegram bot token not configured' }, { status: 500 });
    }

    // Get file path from Telegram
    const fileInfoResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`
    );

    if (!fileInfoResponse.ok) {
      throw new Error('Failed to get file info from Telegram');
    }

    const fileInfo = await fileInfoResponse.json();

    if (!fileInfo.ok) {
      throw new Error('Telegram API error');
    }

    const filePath = fileInfo.result.file_path;
    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;

    // Download the file
    const fileResponse = await fetch(downloadUrl);

    if (!fileResponse.ok) {
      throw new Error('Failed to download file from Telegram');
    }

    const fileBlob = await fileResponse.blob();
    const arrayBuffer = await fileBlob.arrayBuffer();

    // Return the file as a response
    return new Response(arrayBuffer, {
      headers: {
        'Content-Type': fileBlob.type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="telegram_file"`,
      },
    });
  } catch (error) {
    console.error('Error downloading from Telegram:', error);
    return Response.json({ error: 'Failed to download file from Telegram' }, { status: 500 });
  }
}
