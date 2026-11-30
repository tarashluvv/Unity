import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

const ALLOWED = ['admin', 'hr_manager', 'regional_hr', 'city_hr', 'regional_manager'];

async function canAccessEvent(user: any, event: any) {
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
  const rows = await sql`
    SELECT e.*, u.name as created_by_name, u.family_name as created_by_family_name, r.name as region_name, c.name as city_name
    FROM events e
    LEFT JOIN users u ON e.created_by = u.id
    LEFT JOIN regions r ON e.region_id = r.id
    LEFT JOIN cities c ON e.city_id = c.id
    WHERE e.id = ${parseInt(id)}
  `;
  if (!rows.length) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!(await canAccessEvent(user, rows[0]))) return Response.json({ error: 'Forbidden' }, { status: 403 });
  return Response.json({ event: rows[0], success: true });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.role || !ALLOWED.includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  const existingRows = await sql`SELECT * FROM events WHERE id = ${parseInt(id)}`;
  if (!existingRows.length) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!(await canAccessEvent(user, existingRows[0]))) return Response.json({ error: 'Forbidden' }, { status: 403 });

  const body = await request.json();
  const { title, description, event_type, event_date, location, photo_url, region_id, city_id } = body;
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  const map: Record<string, unknown> = { title, description, event_type, event_date, location, photo_url, region_id, city_id };
  for (const [k, v] of Object.entries(map)) {
    if (v !== undefined) { setClauses.push(`${k} = $${idx++}`); values.push(v); }
  }
  setClauses.push(`updated_at = NOW()`);
  if (setClauses.length === 1) return Response.json({ error: 'No fields to update' }, { status: 400 });
  values.push(parseInt(id));
  const result = await sql(`UPDATE events SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return Response.json({ event: result[0], success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.role || !ALLOWED.includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const existingRows = await sql`SELECT * FROM events WHERE id = ${parseInt(id)}`;
  if (!existingRows.length) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!(await canAccessEvent(user, existingRows[0]))) return Response.json({ error: 'Forbidden' }, { status: 403 });
  await sql`DELETE FROM events WHERE id = ${parseInt(id)}`;
  return Response.json({ success: true });
}
