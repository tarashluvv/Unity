import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';

/**
 * GET /api/category-access
 * Get all category access permissions
 */
export async function GET(request: NextRequest) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  // Only admins can view category access permissions
  if (user.role !== 'admin') {
    return forbidden('Only admins can view category access permissions');
  }

  const searchParams = request.nextUrl.searchParams;
  const userId = searchParams.get('user_id');
  const categoryId = searchParams.get('category_id');

  try {
    let query = `
      SELECT 
        ca.*,
        c.name as category_name,
        c.type as category_type,
        u.name as user_name,
        u.telegram_id,
        gb.name as granted_by_name
      FROM category_access ca
      JOIN categories c ON ca.category_id = c.id
      JOIN users u ON ca.user_id = u.id
      LEFT JOIN users gb ON ca.granted_by = gb.id
      WHERE 1=1
    `;
    const values: any[] = [];
    let paramIndex = 1;

    if (userId) {
      query += ` AND ca.user_id = $${paramIndex}`;
      values.push(parseInt(userId));
      paramIndex++;
    }

    if (categoryId) {
      query += ` AND ca.category_id = $${paramIndex}`;
      values.push(parseInt(categoryId));
      paramIndex++;
    }

    query += ' ORDER BY ca.granted_at DESC';

    const permissions = await sql(query, values);

    return Response.json({ permissions });
  } catch (error) {
    console.error('Error fetching category access:', error);
    return Response.json({ error: 'Failed to fetch category access' }, { status: 500 });
  }
}

/**
 * POST /api/category-access
 * Grant category access to user
 */
export async function POST(request: NextRequest) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  // Only admins can grant category access
  if (user.role !== 'admin') {
    return forbidden('Only admins can grant category access');
  }

  try {
    const body = await request.json();
    const { category_id, user_id, can_view, can_edit, can_delete } = body;

    if (!category_id || !user_id) {
      return badRequest('category_id and user_id are required');
    }

    // Check if user is an HR manager
    const targetUser = await sql`SELECT id, role FROM users WHERE id = ${user_id}`;
    if (targetUser.length === 0) {
      return badRequest('User not found');
    }
    if (targetUser[0].role !== 'hr_manager') {
      return badRequest('Can only grant category access to HR managers');
    }

    // Check if category exists
    const category = await sql`SELECT id FROM categories WHERE id = ${category_id}`;
    if (category.length === 0) {
      return badRequest('Category not found');
    }

    // Check if access already exists
    const existing = await sql`
      SELECT id FROM category_access 
      WHERE category_id = ${category_id} AND user_id = ${user_id}
    `;

    if (existing.length > 0) {
      // Update existing access
      const result = await sql`
        UPDATE category_access
        SET 
          can_view = ${can_view !== undefined ? can_view : true},
          can_edit = ${can_edit !== undefined ? can_edit : false},
          can_delete = ${can_delete !== undefined ? can_delete : false},
          granted_by = ${user.id},
          granted_at = CURRENT_TIMESTAMP
        WHERE category_id = ${category_id} AND user_id = ${user_id}
        RETURNING *
      `;
      return Response.json({ permission: result[0] });
    } else {
      // Create new access
      const result = await sql`
        INSERT INTO category_access (category_id, user_id, can_view, can_edit, can_delete, granted_by)
        VALUES (
          ${category_id}, 
          ${user_id}, 
          ${can_view !== undefined ? can_view : true},
          ${can_edit !== undefined ? can_edit : false},
          ${can_delete !== undefined ? can_delete : false},
          ${user.id}
        )
        RETURNING *
      `;
      return Response.json({ permission: result[0] }, { status: 201 });
    }
  } catch (error) {
    console.error('Error granting category access:', error);
    return Response.json({ error: 'Failed to grant category access' }, { status: 500 });
  }
}

/**
 * DELETE /api/category-access
 * Revoke category access from user
 */
export async function DELETE(request: NextRequest) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  // Only admins can revoke category access
  if (user.role !== 'admin') {
    return forbidden('Only admins can revoke category access');
  }

  const searchParams = request.nextUrl.searchParams;
  const categoryId = searchParams.get('category_id');
  const userId = searchParams.get('user_id');

  if (!categoryId || !userId) {
    return badRequest('category_id and user_id parameters are required');
  }

  try {
    const result = await sql`
      DELETE FROM category_access 
      WHERE category_id = ${categoryId} AND user_id = ${userId}
      RETURNING id
    `;

    if (result.length === 0) {
      return Response.json({ error: 'Permission not found' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error revoking category access:', error);
    return Response.json({ error: 'Failed to revoke category access' }, { status: 500 });
  }
}
