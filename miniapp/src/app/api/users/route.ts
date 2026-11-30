import sql from '@/app/api/utils/sql';
import { NextRequest } from 'next/server';
import { requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const searchParams = request.nextUrl.searchParams;
    const role = searchParams.get('role');

    let query = `
      SELECT 
        u.*,
        r.name as assigned_region_name
      FROM users u
      LEFT JOIN regions r ON u.assigned_region_id = r.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (role) {
      query += ` AND u.role = $1`;
      params.push(role);
    }

    query += ` ORDER BY u.created_at DESC`;

    const users = await sql(query, params);

    return Response.json({ users, success: true });
  } catch (error) {
    console.error('Error fetching users:', error);
    return Response.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}
