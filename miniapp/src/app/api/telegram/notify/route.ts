import { NextRequest } from 'next/server';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export async function POST(request: NextRequest) {
  try {
    const { chatId, message } = await request.json();

    if (!TELEGRAM_BOT_TOKEN) {
      return Response.json({ success: false, error: 'Bot token not configured' }, { status: 500 });
    }

    if (!chatId || !message) {
      return Response.json({ success: false, error: 'Missing chatId or message' }, { status: 400 });
    }

    const telegramUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    const response = await fetch(telegramUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
    });

    const data = await response.json();

    if (!data.ok) {
      console.error('Telegram API error:', data);
      return Response.json({ success: false, error: data.description }, { status: 500 });
    }

    return Response.json({ success: true, messageId: data.result.message_id });
  } catch (error) {
    console.error('Error sending Telegram notification:', error);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
