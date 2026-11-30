import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

const ALLOWED = ['admin', 'hr_manager', 'regional_hr', 'city_hr', 'regional_manager'];

async function canAccessEvent(user: any, eventId: number) {
  const ev = await sql`SELECT id, city_id, region_id, created_by FROM events WHERE id = ${eventId} LIMIT 1`;
  if (!ev.length) return false;
  const event = ev[0];
  if (user.role === 'admin') return true;
  const u = await sql`SELECT assigned_region_id, assigned_city_id FROM users WHERE id = ${user.userId} LIMIT 1`;
  const dbUser = u[0] || {};
  if (user.role === 'city_hr') return Number(dbUser.assigned_city_id) === Number(event.city_id);
  if (user.role === 'regional_hr' || user.role === 'regional_manager') return Number(dbUser.assigned_region_id) === Number(event.region_id);
  if (user.role === 'hr_manager') return Number(event.created_by) === Number(user.userId);
  return false;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.role || !ALLOWED.includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const eventId = parseInt(id);
  if (!(await canAccessEvent(user, eventId))) return Response.json({ error: 'Forbidden' }, { status: 403 });

  const participants = await sql`
    SELECT ep.*, a.last_name, a.first_name, a.full_name, a.phone, a.telegram, a.role_title, a.position, a.project, c.name as city_name
    FROM event_participants ep
    JOIN activists a ON ep.activist_id = a.id
    LEFT JOIN cities c ON a.city_id = c.id
    WHERE ep.event_id = ${eventId}
    ORDER BY a.last_name, a.first_name, a.full_name
  `;
  return Response.json({ participants, success: true });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.role || !ALLOWED.includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const eventId = parseInt(id);
  if (!(await canAccessEvent(user, eventId))) return Response.json({ error: 'Forbidden' }, { status: 403 });

  const body = await request.json();
  const { activist_ids } = body;
  if (!activist_ids || !Array.isArray(activist_ids) || activist_ids.length === 0) {
    return Response.json({ error: 'activist_ids array is required' }, { status: 400 });
  }
  let added = 0;
  for (const activistId of activist_ids) {
    const rows = await sql`
      INSERT INTO event_participants (event_id, activist_id, added_by)
      VALUES (${eventId}, ${Number(activistId)}, ${user.userId})
      ON CONFLICT (event_id, activist_id) DO NOTHING
      RETURNING id
    `;
    if (rows.length) added++;
  }
  return Response.json({ added, success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.role || !ALLOWED.includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const eventId = parseInt(id);
  if (!(await canAccessEvent(user, eventId))) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const body = await request.json();
  const { activist_id } = body;
  if (!activist_id) return Response.json({ error: 'activist_id required' }, { status: 400 });
  await sql`DELETE FROM event_participants WHERE event_id = ${eventId} AND activist_id = ${Number(activist_id)}`;
  return Response.json({ success: true });
}
