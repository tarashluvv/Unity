import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';

export async function POST(request: NextRequest) {
  const admin = await getUser(request);
  if (!admin) return unauthorized();
  if (admin.role !== 'admin') return forbidden('Only admin can resolve login requests');

  try {
    const body = await request.json();
    const requestId = String(body.request_id || '');
    const action = String(body.action || ''); // approve | reject
    if (!requestId || !['approve', 'reject'].includes(action)) return badRequest('request_id and action required');

    const status = action === 'approve' ? 'approved' : 'rejected';
    const rows = await sql`
      UPDATE login_requests
      SET status=${status}, resolved_by=${admin.id}, resolved_at=NOW(), resolution_note=${body.note || null}
      WHERE id=${requestId}::uuid AND status='pending'
      RETURNING *
    `;
    if (!rows.length) return Response.json({ error: 'Request not found or already resolved' }, { status: 404 });

    await sql`INSERT INTO audit_log (actor_user_id, action, entity, entity_id, payload) VALUES (${admin.id}, ${`login_request_${status}`}, 'login_request', ${requestId}, ${JSON.stringify({ targetUserId: rows[0].user_id })}::jsonb)`.catch(() => null);

    return Response.json({ success: true, request: rows[0] });
  } catch (e) {
    console.error('password-login resolve error', e);
    return Response.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const admin = await getUser(request);
  if (!admin) return unauthorized();
  if (admin.role !== 'admin') return forbidden('Only admin can view login requests');
  const rows = await sql`
    SELECT lr.*, u.name, u.family_name, u.role as user_role, u.telegram_id
    FROM login_requests lr
    JOIN users u ON u.id = lr.user_id
    ORDER BY lr.requested_at DESC
    LIMIT 100
  `;
  return Response.json({ success: true, requests: rows });
}
