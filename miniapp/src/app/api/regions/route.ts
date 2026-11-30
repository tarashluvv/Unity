import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken, requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('category_id');
    const type = searchParams.get('type');

    let regions;
    if (categoryId) {
      regions = await sql`
        SELECT r.id, r.name, r.category_id, r.created_at,
               c.name as category_name, c.type as category_type
        FROM regions r
        JOIN categories c ON r.category_id = c.id
        WHERE r.category_id = ${categoryId}
        ORDER BY r.id ASC
      `;
    } else if (type) {
      regions = await sql`
        SELECT r.id, r.name, r.category_id, r.created_at,
               c.name as category_name, c.type as category_type
        FROM regions r
        JOIN categories c ON r.category_id = c.id
        WHERE c.type = ${type}
        ORDER BY r.name ASC
      `;
    } else {
      regions = await sql`
        SELECT r.id, r.name, r.category_id, r.created_at,
               c.name as category_name, c.type as category_type
        FROM regions r
        JOIN categories c ON r.category_id = c.id
        ORDER BY r.category_id ASC, r.id ASC
      `;
    }

    return Response.json({ success: true, regions });
  } catch (error) {
    console.error('Get regions error:', error);
    return Response.json({ error: 'Failed to fetch regions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const body = await request.json();
    const { name, category_id } = body;

    if (!name || !category_id) {
      return Response.json({ error: 'Name and category_id are required' }, { status: 400 });
    }

    const newRegions = await sql`
      INSERT INTO regions (name, category_id)
      VALUES (${name}, ${category_id})
      RETURNING id, name, category_id, created_at
    `;

    return Response.json({ success: true, region: newRegions[0] });
  } catch (error) {
    console.error('Create region error:', error);
    return Response.json({ error: 'Failed to create region' }, { status: 500 });
  }
}
