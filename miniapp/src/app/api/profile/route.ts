import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const users = await sql`
      SELECT id, telegram_id, name, family_name, birth_date, profile_photo_url, role, permissions, assigned_region_id
      FROM users
      WHERE id = ${user.userId}
    `;

    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    return Response.json({ success: true, user: users[0] });
  } catch (error) {
    console.error('Get profile error:', error);
    return Response.json({ error: 'Failed to fetch profile' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, family_name, birth_date, profile_photo_url } = body;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (family_name !== undefined) {
      updates.push(`family_name = $${paramIndex++}`);
      values.push(family_name);
    }
    if (birth_date !== undefined) {
      updates.push(`birth_date = $${paramIndex++}`);
      values.push(birth_date);
    }
    if (profile_photo_url !== undefined) {
      updates.push(`profile_photo_url = $${paramIndex++}`);
      values.push(profile_photo_url);
    }

    if (updates.length === 0) {
      return Response.json({ error: 'No fields to update' }, { status: 400 });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(user.userId);

    const query = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, telegram_id, name, family_name, birth_date, profile_photo_url, role, permissions, assigned_region_id
    `;

    const updatedUsers = await sql(query, values);

    return Response.json({ success: true, user: updatedUsers[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    return Response.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
