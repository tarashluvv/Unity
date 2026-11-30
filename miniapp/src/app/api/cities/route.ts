import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken, requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const regionId = searchParams.get('region_id');

    let cities;
    if (regionId) {
      cities = await sql`
        SELECT c.id, c.name, c.region_id, c.created_at, r.name as region_name
        FROM cities c JOIN regions r ON c.region_id = r.id
        WHERE c.region_id = ${regionId}
        ORDER BY c.name ASC
      `;
    } else {
      cities = await sql`
        SELECT c.id, c.name, c.region_id, c.created_at, r.name as region_name
        FROM cities c JOIN regions r ON c.region_id = r.id
        ORDER BY c.name ASC
      `;
    }

    return Response.json({ success: true, cities });
  } catch (error) {
    console.error('Get cities error:', error);
    return Response.json({ error: 'Failed to fetch cities' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const body = await request.json();
    const { name, region_id } = body;

    if (!name || !region_id) {
      return Response.json({ error: 'Name and region_id are required' }, { status: 400 });
    }

    const newCities = await sql`
      INSERT INTO cities (name, region_id)
      VALUES (${name}, ${region_id})
      RETURNING id, name, region_id, created_at
    `;

    return Response.json({ success: true, city: newCities[0] });
  } catch (error) {
    console.error('Create city error:', error);
    return Response.json({ error: 'Failed to create city' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return Response.json({ error: 'City ID is required' }, { status: 400 });

    const deleted = await sql`DELETE FROM cities WHERE id = ${id} RETURNING id`;

    if (deleted.length === 0) return Response.json({ error: 'City not found' }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete city error:', error);
    return Response.json({ error: 'Failed to delete city' }, { status: 500 });
  }
}
