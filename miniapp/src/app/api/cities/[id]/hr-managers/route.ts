import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';

/**
 * GET /api/cities/[id]/hr-managers
 * Get HR managers assigned to city
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  // Only admins can view HR manager assignments
  if (user.role !== 'admin') {
    return forbidden('Only admins can view HR manager assignments');
  }

  try {
    const managers = await sql`
      SELECT 
        chm.*,
        u.name as manager_name,
        u.telegram_id,
        ab.name as assigned_by_name
      FROM city_hr_managers chm
      JOIN users u ON chm.user_id = u.id
      LEFT JOIN users ab ON chm.assigned_by = ab.id
      WHERE chm.city_id = ${id}
      ORDER BY chm.assigned_at DESC
    `;

    return Response.json({ managers });
  } catch (error) {
    console.error('Error fetching HR managers:', error);
    return Response.json({ error: 'Failed to fetch HR managers' }, { status: 500 });
  }
}

/**
 * POST /api/cities/[id]/hr-managers
 * Assign HR manager to city
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  // Only admins can assign HR managers
  if (user.role !== 'admin') {
    return forbidden('Only admins can assign HR managers');
  }

  try {
    const body = await request.json();
    const { user_id } = body;

    if (!user_id) {
      return badRequest('user_id is required');
    }

    // Check if user exists and is an HR manager
    const targetUser = await sql`SELECT id, role FROM users WHERE id = ${user_id}`;
    if (targetUser.length === 0) {
      return badRequest('User not found');
    }
    if (targetUser[0].role !== 'hr_manager') {
      return badRequest('User must be an HR manager');
    }

    // Check if already assigned
    const existing = await sql`
      SELECT id FROM city_hr_managers 
      WHERE city_id = ${id} AND user_id = ${user_id}
    `;
    if (existing.length > 0) {
      return Response.json({ error: 'HR manager already assigned to this city' }, { status: 409 });
    }

    const result = await sql`
      INSERT INTO city_hr_managers (city_id, user_id, assigned_by)
      VALUES (${id}, ${user_id}, ${user.id})
      RETURNING *
    `;

    return Response.json({ assignment: result[0] }, { status: 201 });
  } catch (error) {
    console.error('Error assigning HR manager:', error);
    return Response.json({ error: 'Failed to assign HR manager' }, { status: 500 });
  }
}

/**
 * DELETE /api/cities/[id]/hr-managers
 * Remove HR manager from city
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  // Only admins can remove HR managers
  if (user.role !== 'admin') {
    return forbidden('Only admins can remove HR managers');
  }

  const searchParams = request.nextUrl.searchParams;
  const userId = searchParams.get('user_id');

  if (!userId) {
    return badRequest('user_id parameter is required');
  }

  try {
    const result = await sql`
      DELETE FROM city_hr_managers 
      WHERE city_id = ${id} AND user_id = ${userId}
      RETURNING id
    `;

    if (result.length === 0) {
      return Response.json({ error: 'Assignment not found' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error removing HR manager:', error);
    return Response.json({ error: 'Failed to remove HR manager' }, { status: 500 });
  }
}
