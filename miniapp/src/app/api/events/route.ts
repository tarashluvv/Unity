import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const allowed = ['admin', 'hr_manager', 'regional_hr', 'city_hr', 'regional_manager'];
  if (!user.role || !allowed.includes(user.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const sp = request.nextUrl.searchParams;
    const search = sp.get('search') || '';
    const eventType = sp.get('event_type') || '';
    const regionId = sp.get('region_id') || '';

    let query = `
      SELECT
        e.*,
        u.name as created_by_name,
        u.family_name as created_by_family_name,
        r.name as region_name,
        c.name as city_name,
        COUNT(ep.id)::int as participant_count
      FROM events e
      LEFT JOIN users u ON e.created_by = u.id
      LEFT JOIN regions r ON e.region_id = r.id
      LEFT JOIN cities c ON e.city_id = c.id
      LEFT JOIN event_participants ep ON e.id = ep.event_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    let idx = 1;

    // Scope by role
    if (user.role === 'city_hr' || user.role === 'hr_manager') {
      // city_hr: own city; hr_manager legacy: own created events
      if (user.role === 'city_hr') {
        // city scope handled by assigned_city_id - fetch from DB
        const u = await sql`SELECT assigned_city_id, assigned_region_id FROM users WHERE id = ${user.userId} LIMIT 1`;
        if (u[0]?.assigned_city_id) { query += ` AND e.city_id = $${idx}`; params.push(u[0].assigned_city_id); idx++; }
        else { query += ` AND e.created_by = $${idx}`; params.push(user.userId); idx++; }
      } else {
        query += ` AND e.created_by = $${idx}`;
        params.push(user.userId);
        idx++;
      }
    }
    if (user.role === 'regional_hr' || user.role === 'regional_manager') {
      const u = await sql`SELECT assigned_region_id FROM users WHERE id = ${user.userId} LIMIT 1`;
      if (u[0]?.assigned_region_id) { query += ` AND e.region_id = $${idx}`; params.push(u[0].assigned_region_id); idx++; }
    }

    if (search) {
      query += ` AND (LOWER(e.title) LIKE LOWER($${idx}) OR LOWER(e.description) LIKE LOWER($${idx}))`;
      params.push(`%${search}%`);
      idx++;
    }
    if (eventType) {
      query += ` AND e.event_type = $${idx}`;
      params.push(eventType);
      idx++;
    }
    if (regionId) {
      query += ` AND e.region_id = $${idx}`;
      params.push(parseInt(regionId));
      idx++;
    }

    query += ` GROUP BY e.id, u.name, u.family_name, r.name, c.name ORDER BY e.created_at DESC`;

    const events = await sql(query, params);
    return Response.json({ events, success: true });
  } catch (error) {
    console.error('Error fetching events:', error);
    return Response.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const allowed = ['admin', 'hr_manager', 'regional_hr', 'city_hr', 'regional_manager'];
  if (!user.role || !allowed.includes(user.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { title, description, event_type, event_date, location, photo_url, region_id, city_id } =
      body;

    if (!title || !event_type) {
      return Response.json({ error: 'Title and event type are required' }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO events (title, description, event_type, event_date, location, photo_url, region_id, city_id, created_by)
      VALUES (
        ${title},
        ${description || null},
        ${event_type},
        ${event_date || null},
        ${location || null},
        ${photo_url || null},
        ${region_id || null},
        ${city_id || null},
        ${user.userId}
      )
      RETURNING *
    `;

    return Response.json({ event: result[0], success: true });
  } catch (error) {
    console.error('Error creating event:', error);
    return Response.json({ error: 'Failed to create event' }, { status: 500 });
  }
}
