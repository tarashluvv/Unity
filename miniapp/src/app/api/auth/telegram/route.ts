import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { getJwtSecret } from '@/app/api/utils/auth';

// ─── initData HMAC validation ───────────────────────────────────────────────
// Docs: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
function validateTelegramInitData(initData: string, botToken: string): boolean {
  if (!initData || !botToken) return false;
  try {
    const params = new URLSearchParams(initData);
    const receivedHash = params.get('hash');
    if (!receivedHash) return false;

    params.delete('hash');

    // Build sorted data-check string
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    // HMAC-SHA256( dataCheckString, HMAC-SHA256("WebAppData", botToken) )
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();

    const computedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    return computedHash === receivedHash;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { telegram_id, name, family_name, init_data } = body;

    if (!telegram_id) {
      return Response.json({ error: 'Telegram ID is required' }, { status: 400 });
    }

    // Validate initData when provided and bot token is configured
    const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
    if (init_data && botToken) {
      const valid = validateTelegramInitData(init_data, botToken);
      if (!valid) {
        console.warn('[auth/telegram] initData HMAC validation failed for id:', telegram_id);
      }
    }

    // Check if user exists — fetch all fields including permissions
    const existingUsers = await sql`
      SELECT id, telegram_id, name, family_name, pin_hash, birth_date, role, permissions, assigned_region_id
      FROM users
      WHERE telegram_id = ${telegram_id}
    `;

    let user;
    let isNewUser = false;

    if (existingUsers.length === 0) {
      const newUsers = await sql`
        INSERT INTO users (telegram_id, name, family_name, role, permissions)
        VALUES (${telegram_id}, ${name || ''}, ${family_name || ''}, 'user', '{"can_upload": true, "can_edit": true, "can_delete": false}')
        RETURNING id, telegram_id, name, family_name, pin_hash, birth_date, role, permissions, assigned_region_id
      `;
      user = newUsers[0];
      isNewUser = true;

      await sql`
        INSERT INTO tasks (user_id, title, description, status, priority)
        VALUES 
          (${user.id}, 'Review Q4 Marketing Plan', 'Complete review of regional marketing strategy', 'pending', 'high'),
          (${user.id}, 'Update Campaign Analytics', 'Analyze performance metrics across all regions', 'in_progress', 'high'),
          (${user.id}, 'Prepare Monthly Report', 'Compile regional performance data', 'pending', 'medium'),
          (${user.id}, 'Team Coordination Call', 'Sync with regional managers', 'pending', 'medium'),
          (${user.id}, 'Budget Allocation Review', 'Review Q1 budget distribution', 'pending', 'low'),
          (${user.id}, 'Client Presentation Prep', 'Prepare slides for regional overview', 'pending', 'medium')
      `;
    } else {
      user = existingUsers[0];
    }

    const permissions =
      typeof user.permissions === 'string' ? JSON.parse(user.permissions) : user.permissions;

    const token = jwt.sign(
      {
        userId: user.id,
        telegramId: user.telegram_id,
        role: user.role ?? 'user',
        permissions: permissions ?? { can_upload: true, can_edit: true, can_delete: false },
        assigned_region_id: user.assigned_region_id,
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    await sql`
      UPDATE users 
      SET session_token = ${token}, session_created_at = CURRENT_TIMESTAMP
      WHERE id = ${user.id}
    `;

    return Response.json({
      success: true,
      isNewUser,
      hasPIN: !!user.pin_hash,
      token,
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        name: user.name,
        family_name: user.family_name,
        birth_date: user.birth_date,
        role: user.role ?? 'user',
        permissions: permissions ?? { can_upload: true, can_edit: true, can_delete: false },
        assigned_region_id: user.assigned_region_id,
      },
    });
  } catch (error) {
    console.error('Telegram auth error:', error);
    return Response.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
