import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

async function sendMessage(chatId: string | number, text: string) {
  if (!BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  }).catch(() => null);
}

export async function POST(request: NextRequest) {
  try {
    const update = await request.json();
    const msg = update?.message;
    const chatId = String(msg?.chat?.id || '');
    const text = String(msg?.text || '').trim();

    const adminChatIds = String(process.env.TELEGRAM_ADMIN_CHAT_IDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!chatId || !adminChatIds.includes(chatId)) {
      return Response.json({ ok: true });
    }

    // Approve latest pending login request by admin reply "Unity"
    if (text.toLowerCase() === 'unity') {
      const pending = await sql`
        SELECT lr.id, lr.user_id, u.name, u.family_name
        FROM login_requests lr
        JOIN users u ON u.id = lr.user_id
        WHERE lr.status = 'pending' AND lr.expires_at > NOW()
        ORDER BY lr.requested_at DESC
        LIMIT 1
      `;

      if (!pending.length) {
        await sendMessage(chatId, 'Нет ожидающих запросов на вход.');
        return Response.json({ ok: true });
      }

      const req = pending[0];
      // Find admin user by telegram_id if exists, else null
      const adminUsers = await sql`SELECT id FROM users WHERE telegram_id = ${Number(chatId)} AND role = 'admin' LIMIT 1`.catch(() => [] as any[]);
      const adminId = adminUsers[0]?.id ?? null;

      await sql`
        UPDATE login_requests
        SET status='approved', resolved_by=${adminId}, resolved_at=NOW(), resolution_note='Approved via Telegram reply Unity'
        WHERE id=${req.id}::uuid AND status='pending'
      `;
      await sql`INSERT INTO audit_log (actor_user_id, action, entity, entity_id, payload) VALUES (${adminId}, 'login_request_approved_telegram', 'login_request', ${String(req.id)}, ${JSON.stringify({ chatId, text })}::jsonb)`.catch(() => null);
      await sendMessage(chatId, `✅ Вход одобрен: ${req.name || ''} ${req.family_name || ''}`.trim());
      return Response.json({ ok: true });
    }

    if (text.toLowerCase() === 'reject' || text.toLowerCase() === 'отклонить') {
      const pending = await sql`
        SELECT lr.id, u.name, u.family_name
        FROM login_requests lr
        JOIN users u ON u.id = lr.user_id
        WHERE lr.status = 'pending' AND lr.expires_at > NOW()
        ORDER BY lr.requested_at DESC
        LIMIT 1
      `;
      if (!pending.length) { await sendMessage(chatId, 'Нет ожидающих запросов.'); return Response.json({ ok: true }); }
      const req = pending[0];
      await sql`UPDATE login_requests SET status='rejected', resolved_at=NOW(), resolution_note='Rejected via Telegram' WHERE id=${req.id}::uuid AND status='pending'`;
      await sendMessage(chatId, `❌ Запрос отклонён: ${req.name || ''} ${req.family_name || ''}`.trim());
      return Response.json({ ok: true });
    }

    return Response.json({ ok: true });
  } catch (e) {
    console.error('telegram webhook error', e);
    return Response.json({ ok: true });
  }
}
