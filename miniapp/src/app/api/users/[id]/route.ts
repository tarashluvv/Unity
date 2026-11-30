import sql from '@/app/api/utils/sql';
import { NextRequest } from 'next/server';
import { requireAuth, requireAdmin, isAuthResponse } from '@/app/api/utils/auth';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Admins can view any user; regular users can only view themselves
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const { id } = await params;

    // Non-admins may only fetch their own record
    const rows = await sql`SELECT role FROM users WHERE id = ${auth.userId} LIMIT 1`;
    const callerRole = rows[0]?.role ?? 'user';
    if (callerRole !== 'admin' && String(auth.userId) !== id) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = await sql`
      SELECT 
        u.*,
        r.name as assigned_region_name
      FROM users u
      LEFT JOIN regions r ON u.assigned_region_id = r.id
      WHERE u.id = ${id}
    `;

    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    return Response.json({ user: users[0], success: true });
  } catch (error: any) {
    console.error('Error fetching user:', error);
    return Response.json(
      { error: 'Failed to fetch user', detail: error?.message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Only admins can change roles/permissions — prevents privilege escalation
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;
    const body = await request.json();
    const { role, assignedRegionId, permissions } = body;

    // Get the current user making the request
    const auth = requireAuth(request);
    if (isAuthResponse(auth)) return auth;

    // Block self-demotion - admins cannot demote themselves
    if (role !== undefined && role !== 'admin' && String(auth.userId) === id) {
      return Response.json(
        { error: 'You cannot demote yourself. Have another admin change your role.' },
        { status: 403 }
      );
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (role !== undefined) {
      updates.push(`role = $${paramIndex}`);
      values.push(role);
      paramIndex++;

      // If setting role to view_only, reset all permissions to false
      if (role === 'view_only') {
        updates.push(`permissions = $${paramIndex}`);
        values.push(JSON.stringify({ can_upload: false, can_edit: false, can_delete: false }));
        paramIndex++;
      }
    }

    if (assignedRegionId !== undefined) {
      updates.push(`assigned_region_id = $${paramIndex}`);
      values.push(assignedRegionId);
      paramIndex++;
    }

    if (permissions !== undefined && role !== 'view_only') {
      // Only apply custom permissions if not setting role to view_only
      updates.push(`permissions = $${paramIndex}`);
      values.push(JSON.stringify(permissions));
      paramIndex++;
    }

    if (updates.length === 0) {
      return Response.json({ error: 'No updates provided' }, { status: 400 });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql(query, values);

    if (result.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    return Response.json({ user: result[0], success: true });
  } catch (error: any) {
    console.error('Error updating user:', error);
    return Response.json(
      { error: 'Failed to update user', detail: error?.message },
      { status: 500 }
    );
  }
}
