import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';

export async function GET(_request: NextRequest) {
  try {
    const users = await sql`
      SELECT u.id, u.name, u.family_name, u.role, c.name as city_name, r.name as region_name
      FROM users u
      LEFT JOIN cities c ON u.assigned_city_id = c.id
      LEFT JOIN regions r ON u.assigned_region_id = r.id
      WHERE COALESCE(u.is_active, true) = true
      ORDER BY u.name, u.family_name
      LIMIT 500
    `;
    return Response.json({ success: true, users });
  } catch (e) {
    console.error('password-login users error', e);
    return Response.json({ error: 'Failed' }, { status: 500 });
  }
}
