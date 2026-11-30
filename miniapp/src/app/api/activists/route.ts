import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';
import { isAdmin, isAnyHR, isCityHR, isRegionalHR, getManagedCities } from '@/lib/permissions';
import { normalizeFio, normalizePhone, splitFullName } from '@/lib/normalize';

function scopeWhere(user: any, values: any[], paramIndex: number) {
  let clause = '';
  let idx = paramIndex;
  if (isAdmin(user)) return { clause, idx };
  if (isCityHR(user) && user.assigned_city_id) {
    clause += ` AND a.city_id = $${idx++}`;
    values.push(Number(user.assigned_city_id));
    return { clause, idx };
  }
  if (isRegionalHR(user) && user.assigned_region_id) {
    clause += ` AND a.region_id = $${idx++}`;
    values.push(Number(user.assigned_region_id));
    return { clause, idx };
  }
  // fallback: no access
  clause += ` AND 1=0`;
  return { clause, idx };
}

export async function GET(request: NextRequest) {
  const user = await getUser(request);
  if (!user) return unauthorized();
  if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access to activists');

  const sp = request.nextUrl.searchParams;
  const cityId = sp.get('city_id');
  const regionId = sp.get('region_id');
  const search = sp.get('search');
  const project = sp.get('project');
  const roleTitle = sp.get('role_title');

  try {
    const values: any[] = [];
    let idx = 1;
    let query = `
      SELECT a.*, r.name as region_name, c.name as city_name, u.name as created_by_name
      FROM activists a
      LEFT JOIN regions r ON a.region_id = r.id
      LEFT JOIN cities c ON a.city_id = c.id
      LEFT JOIN users u ON a.created_by = u.id
      WHERE 1=1
    `;
    const scope = scopeWhere(user, values, idx);
    query += scope.clause;
    idx = scope.idx;

    if (cityId) { query += ` AND a.city_id = $${idx++}`; values.push(Number(cityId)); }
    if (regionId) { query += ` AND a.region_id = $${idx++}`; values.push(Number(regionId)); }
    if (project) { query += ` AND LOWER(COALESCE(a.project,'')) LIKE LOWER($${idx++})`; values.push(`%${project}%`); }
    if (roleTitle) { query += ` AND LOWER(COALESCE(a.role_title, a.position,'')) LIKE LOWER($${idx++})`; values.push(`%${roleTitle}%`); }
    if (search) {
      query += ` AND (
        LOWER(COALESCE(a.last_name,'')) LIKE LOWER($${idx}) OR
        LOWER(COALESCE(a.first_name,'')) LIKE LOWER($${idx}) OR
        LOWER(COALESCE(a.full_name,'')) LIKE LOWER($${idx}) OR
        LOWER(COALESCE(a.phone,'')) LIKE LOWER($${idx}) OR
        LOWER(COALESCE(a.telegram,'')) LIKE LOWER($${idx})
      )`;
      values.push(`%${search}%`);
      idx++;
    }

    query += ' ORDER BY a.created_at DESC LIMIT 5000';
    const activists = await sql(query, values);
    return Response.json({ activists });
  } catch (error) {
    console.error('Error fetching activists:', error);
    return Response.json({ error: 'Failed to fetch activists' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getUser(request);
  if (!user) return unauthorized();
  if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access to create activists');

  try {
    const body = await request.json();
    const last_name = (body.last_name ?? splitFullName(body.full_name).last_name ?? '').trim();
    const first_name = (body.first_name ?? splitFullName(body.full_name).first_name ?? '').trim();
    const telegram = (body.telegram ?? body.telegram_tag ?? '').trim() || null;
    const phone = (body.phone ?? '').trim() || null;
    const city_id = body.city_id ? Number(body.city_id) : null;
    const region_id = body.region_id ? Number(body.region_id) : null;
    const birth_date = body.birth_date || null;
    const role_title = (body.role_title ?? body.position ?? '').trim() || null;
    const project = (body.project ?? '').trim() || null;
    const notes = body.notes || null;

    if (!last_name && !first_name) return badRequest('Фамилия или имя обязательны');
    if (!city_id) return badRequest('Город обязателен');

    if (!isAdmin(user)) {
      if (isCityHR(user) && Number(user.assigned_city_id) !== city_id) return forbidden('Можно создавать активистов только в своём городе');
      if (isRegionalHR(user)) {
        const rows = await sql`SELECT region_id FROM cities WHERE id = ${city_id} LIMIT 1`;
        if (!rows.length || Number(rows[0].region_id) !== Number(user.assigned_region_id)) return forbidden('Можно создавать активистов только в своём регионе');
      }
    }

    const phone_normalized = normalizePhone(phone);
    const fio_normalized = normalizeFio(`${last_name} ${first_name}`);
    const full_name = `${last_name} ${first_name}`.trim();

    const result = await sql`
      INSERT INTO activists (
        last_name, first_name, full_name, telegram, phone, phone_normalized, fio_normalized,
        city_id, region_id, birth_date, role_title, project, notes, created_by, position, status
      ) VALUES (
        ${last_name}, ${first_name}, ${full_name}, ${telegram}, ${phone}, ${phone_normalized || null}, ${fio_normalized || null},
        ${city_id}, ${region_id}, ${birth_date}, ${role_title}, ${project}, ${notes}, ${user.id}, ${role_title}, ${'active'}
      ) RETURNING *
    `;
    return Response.json({ activist: result[0] }, { status: 201 });
  } catch (error) {
    console.error('Error creating activist:', error);
    return Response.json({ error: 'Failed to create activist' }, { status: 500 });
  }
}
