import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden } from '@/lib/errors';
import { isHRManager, canManageCity } from '@/lib/permissions';

/**
 * GET /api/cities/[id]/activists
 * Get activists in a specific city
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  // Only admin and hr_manager can view activists
  if (user.role !== 'admin' && !isHRManager(user)) {
    return forbidden('Only admins and HR managers can view activists');
  }

  // HR managers can only view activists in cities they manage
  if (isHRManager(user)) {
    const canManage = await canManageCity(user, parseInt(id));
    if (!canManage) {
      return forbidden('You can only view activists in cities you manage');
    }
  }

  const searchParams = request.nextUrl.searchParams;
  const status = searchParams.get('status');

  try {
    let query = `
      SELECT 
        a.*,
        r.name as region_name,
        c.name as city_name,
        u.name as created_by_name
      FROM activists a
      LEFT JOIN regions r ON a.region_id = r.id
      LEFT JOIN cities c ON a.city_id = c.id
      LEFT JOIN users u ON a.created_by = u.id
      WHERE a.city_id = $1
    `;
    const values: any[] = [id];
    let paramIndex = 2;

    if (status) {
      query += ` AND a.status = $${paramIndex}`;
      values.push(status);
      paramIndex++;
    }

    query += ' ORDER BY a.created_at DESC';

    const activists = await sql(query, values);

    return Response.json({ activists });
  } catch (error) {
    console.error('Error fetching city activists:', error);
    return Response.json({ error: 'Failed to fetch activists' }, { status: 500 });
  }
}
