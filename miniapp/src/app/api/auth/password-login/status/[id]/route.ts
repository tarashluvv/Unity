import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import sql from '@/app/api/utils/sql';
import { getJwtSecret } from '@/app/api/utils/auth';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const rows = await sql`
      SELECT lr.*, u.telegram_id, u.name, u.family_name, u.role, u.permissions, u.assigned_region_id, u.assigned_city_id, u.is_active
      FROM login_requests lr
      JOIN users u ON u.id = lr.user_id
      WHERE lr.id = ${id}::uuid
      LIMIT 1
    `;
    if (!rows.length) return Response.json({ error: 'Not found' }, { status: 404 });
    const r = rows[0];

    if (r.status === 'pending' && new Date(r.expires_at).getTime() < Date.now()) {
      await sql`UPDATE login_requests SET status='expired', resolved_at=NOW() WHERE id=${id}::uuid`;
      return Response.json({ success: true, status: 'expired' });
    }

    if (r.status !== 'approved') {
      return Response.json({ success: true, status: r.status });
    }

    // Issue token once approved
    const permissions = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions;
    const token = jwt.sign(
      {
        userId: r.user_id,
        telegramId: r.telegram_id,
        role: r.role,
        permissions: permissions ?? { can_upload: false, can_edit: true, can_delete: true },
        assigned_region_id: r.assigned_region_id,
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    await sql`UPDATE users SET session_token=${token}, session_created_at=CURRENT_TIMESTAMP WHERE id=${r.user_id}`;
    // mark consumed
    await sql`UPDATE login_requests SET status='approved_consumed', resolved_at=COALESCE(resolved_at,NOW()) WHERE id=${id}::uuid AND status='approved'`;

    return Response.json({
      success: true,
      status: 'approved',
      token,
      user: {
        id: r.user_id,
        telegram_id: r.telegram_id,
        name: r.name,
        family_name: r.family_name,
        role: r.role,
        permissions,
        assigned_region_id: r.assigned_region_id,
        assigned_city_id: r.assigned_city_id,
      },
    });
  } catch (e) {
    console.error('password-login status error', e);
    return Response.json({ error: 'Failed' }, { status: 500 });
  }
}
