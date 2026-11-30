import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, notFound, badRequest } from '@/lib/errors';
import { isAdmin, isCityHR, isRegionalHR, isAnyHR } from '@/lib/permissions';
import { normalizeFio, normalizePhone, splitFullName } from '@/lib/normalize';

async function canAccessActivist(user: any, activist: any) {
  if (isAdmin(user)) return true;
  if (isCityHR(user)) return Number(user.assigned_city_id) === Number(activist.city_id);
  if (isRegionalHR(user)) return Number(user.assigned_region_id) === Number(activist.region_id);
  return false;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) return unauthorized();
  if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access');

  const { id } = await params;
  const rows = await sql`
    SELECT a.*, r.name as region_name, c.name as city_name, u.name as created_by_name
    FROM activists a
    LEFT JOIN regions r ON a.region_id = r.id
    LEFT JOIN cities c ON a.city_id = c.id
    LEFT JOIN users u ON a.created_by = u.id
    WHERE a.id = ${id}
  `;
  if (!rows.length) return notFound('Activist not found');
  const activist = rows[0];
  if (!(await canAccessActivist(user, activist))) return forbidden('No access to this activist');
  return Response.json({ activist });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) return unauthorized();
  if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access');

  const { id } = await params;
  const existing = await sql`SELECT * FROM activists WHERE id = ${id}`;
  if (!existing.length) return notFound('Activist not found');
  if (!(await canAccessActivist(user, existing[0]))) return forbidden('No access to this activist');

  const body = await request.json();
  const last_name = (body.last_name ?? splitFullName(body.full_name).last_name ?? existing[0].last_name ?? '').trim();
  const first_name = (body.first_name ?? splitFullName(body.full_name).first_name ?? existing[0].first_name ?? '').trim();
  const telegram = body.telegram !== undefined ? (body.telegram || null) : existing[0].telegram;
  const phone = body.phone !== undefined ? (body.phone || null) : existing[0].phone;
  const city_id = body.city_id !== undefined ? (body.city_id ? Number(body.city_id) : null) : existing[0].city_id;
  const region_id = body.region_id !== undefined ? (body.region_id ? Number(body.region_id) : null) : existing[0].region_id;
  const birth_date = body.birth_date !== undefined ? (body.birth_date || null) : existing[0].birth_date;
  const role_title = body.role_title !== undefined ? (body.role_title || null) : (body.position !== undefined ? (body.position || null) : existing[0].role_title);
  const project = body.project !== undefined ? (body.project || null) : existing[0].project;
  const notes = body.notes !== undefined ? (body.notes || null) : existing[0].notes;

  if (!last_name && !first_name) return badRequest('Фамилия или имя обязательны');
  if (!isAdmin(user)) {
    if (isCityHR(user) && Number(user.assigned_city_id) !== Number(city_id)) return forbidden('Можно редактировать только свой город');
    if (isRegionalHR(user) && Number(user.assigned_region_id) !== Number(region_id)) return forbidden('Можно редактировать только свой регион');
  }

  const phone_normalized = normalizePhone(phone);
  const fio_normalized = normalizeFio(`${last_name} ${first_name}`);
  const full_name = `${last_name} ${first_name}`.trim();

  const result = await sql`
    UPDATE activists SET
      last_name=${last_name}, first_name=${first_name}, full_name=${full_name},
      telegram=${telegram}, phone=${phone}, phone_normalized=${phone_normalized || null}, fio_normalized=${fio_normalized || null},
      city_id=${city_id}, region_id=${region_id}, birth_date=${birth_date}, role_title=${role_title}, position=${role_title},
      project=${project}, notes=${notes}, updated_at=NOW()
    WHERE id=${id}
    RETURNING *
  `;
  return Response.json({ activist: result[0] });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) return unauthorized();
  // Per requirements: admins, regional_hr, city_hr can delete activists in scope
  if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access');

  const { id } = await params;
  const existing = await sql`SELECT * FROM activists WHERE id = ${id}`;
  if (!existing.length) return notFound('Activist not found');
  if (!(await canAccessActivist(user, existing[0]))) return forbidden('No access to this activist');

  await sql`DELETE FROM activists WHERE id = ${id}`;
  return Response.json({ success: true });
}
