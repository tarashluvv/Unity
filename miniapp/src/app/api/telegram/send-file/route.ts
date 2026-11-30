import { NextRequest } from 'next/server';
import { requireAuth, isAuthResponse } from '@/app/api/utils/auth';

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const body = await request.json();
    const { chatId, fileId, fileName } = body;

    if (!chatId || !fileId) {
      return Response.json({ error: 'Chat ID and File ID are required' }, { status: 400 });
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      return Response.json({ error: 'Telegram bot token not configured' }, { status: 500 });
    }

    // Send the file to the user via Telegram bot
    const sendUrl = `https://api.telegram.org/bot${botToken}/sendDocument`;
    const formData = new FormData();
    formData.append('chat_id', chatId.toString());
    formData.append('document', fileId);
    if (fileName) {
      formData.append('caption', fileName);
    }

    const sendResponse = await fetch(sendUrl, {
      method: 'POST',
      body: formData,
    });

    const result = await sendResponse.json();

    if (!result.ok) {
      console.error('Telegram send error:', result);
      return Response.json({ error: 'Failed to send file via Telegram' }, { status: 500 });
    }

    return Response.json({ success: true, message: 'File sent successfully' });
  } catch (error) {
    console.error('Error sending file via Telegram:', error);
    return Response.json({ error: 'Failed to send file via Telegram' }, { status: 500 });
  }
}
