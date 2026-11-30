import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/app/api/utils/sql';
import { badRequest } from '@/lib/errors';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

async function sendTelegram(text: string) {
  const chatIds = String(process.env.TELEGRAM_ADMIN_CHAT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!BOT_TOKEN || chatIds.length === 0) return;
  await Promise.all(chatIds.map(async (chatId) => {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    }).catch(() => null);
  }));
}

async function verifySharedPassword(password: string) {
  const hash = process.env.SHARED_LOGIN_PASSWORD_HASH;
  const plain = process.env.SHARED_LOGIN_PASSWORD;
  if (hash) return bcrypt.compare(password, hash);
  if (plain) return password === plain;
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const userId = Number(body.user_id);
    const clientType = String(body.client_type || 'web');

    if (!userId) return badRequest('user_id is required');

    const users = await sql`SELECT id, name, family_name, role, telegram_id, assigned_region_id, assigned_city_id, is_active FROM users WHERE id = ${userId} LIMIT 1`;
    if (!users.length || users[0].is_active === false) return Response.json({ error: 'Пользователь не найден' }, { status: 404 });
    const u = users[0];

    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    const rows = await sql`
      INSERT INTO login_requests (user_id, status, client_type, ip_address)
      VALUES (${userId}, 'pending', ${clientType}, ${ip})
      RETURNING id, status, requested_at, expires_at
    `;
    const reqRow = rows[0];

    const text = `🔐 <b>Запрос резервного входа</b>\n\nПользователь: ${u.name || ''} ${u.family_name || ''} (ID: ${u.id})\nРоль: ${u.role}\nКлиент: ${clientType}\nIP: ${ip}\nЗапрос: ${reqRow.id}\n\nПодтвердите или отклоните в админ-панели: раздел "Запросы входа".`;
    await sendTelegram(text);

    await sql`INSERT INTO audit_log (actor_user_id, action, entity, entity_id, payload) VALUES (${userId}, 'login_request_created', 'login_request', ${String(reqRow.id)}, ${JSON.stringify({ clientType, ip })}::jsonb)`.catch(() => null);

    return Response.json({ success: true, request: reqRow });
  } catch (e) {
    console.error('password-login request error', e);
    return Response.json({ error: 'Failed to create login request' }, { status: 500 });
  }
}
