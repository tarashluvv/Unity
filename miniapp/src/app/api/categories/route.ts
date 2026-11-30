import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken, requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const categories = await sql`
      SELECT id, name, type, created_at
      FROM categories
      ORDER BY id ASC
    `;

    return Response.json({ success: true, categories });
  } catch (error) {
    console.error('Get categories error:', error);
    return Response.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const body = await request.json();
    const { name, type } = body;

    if (!name || !type) {
      return Response.json({ error: 'Name and type are required' }, { status: 400 });
    }

    const newCategories = await sql`
      INSERT INTO categories (name, type)
      VALUES (${name}, ${type})
      RETURNING id, name, type, created_at
    `;

    return Response.json({ success: true, category: newCategories[0] });
  } catch (error) {
    console.error('Create category error:', error);
    return Response.json({ error: 'Failed to create category' }, { status: 500 });
  }
}
