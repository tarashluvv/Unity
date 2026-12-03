import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken, verifyToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('category_id');
    const regionId = searchParams.get('region_id');
    const cityId = searchParams.get('city_id');

    let queryParts = [];
    let params: any[] = [];

    if (search) {
      queryParts.push(
        `(LOWER(c.title) LIKE LOWER($${params.length + 1}) OR LOWER(c.description) LIKE LOWER($${params.length + 2}))`
      );
      params.push('%' + search + '%', '%' + search + '%');
    }

    if (categoryId) {
      queryParts.push(`c.category_id = $${params.length + 1}`);
      params.push(categoryId);
    }

    if (regionId) {
      queryParts.push(`c.region_id = $${params.length + 1}`);
      params.push(regionId);
    }

    if (cityId) {
      queryParts.push(`c.city_id = $${params.length + 1}`);
      params.push(cityId);
    }

    const whereClause = queryParts.length > 0 ? 'WHERE ' + queryParts.join(' AND ') : '';

    const campaigns = await sql(
      `SELECT c.id, c.title, c.description, c.status, c.category_id, c.region_id, c.city_id, c.team_leader_name, c.team_leader_activist_id, c.created_at,
              COUNT(cr.id) as region_count
       FROM campaigns c
       LEFT JOIN campaign_regions cr ON c.id = cr.campaign_id
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      params
    );

    return Response.json({ success: true, campaigns });
  } catch (error) {
    console.error('Get campaigns error:', error);
    return Response.json({ error: 'Failed to fetch campaigns' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
  const user = await verifyToken(token);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  // Allow admins and any user with can_edit permission
  const canCreate = user.role === 'admin' || user.permissions?.can_edit === true;
  if (!canCreate)
    return Response.json({ error: 'Нет прав для создания кампании' }, { status: 403 });

  try {
    const body = await request.json();
    const { title, description, status, category_id, region_id, city_id, team_leader_name, team_leader_activist_id } = body;

    if (!title) {
      return Response.json({ error: 'Title is required' }, { status: 400 });
    }

    const newCampaigns = await sql`
      INSERT INTO campaigns (title, description, status, category_id, region_id, city_id, team_leader_name, team_leader_activist_id)
      VALUES (
        ${title},
        ${description || ''},
        ${status || 'Претендент'},
        ${category_id || null},
        ${region_id || null},
        ${city_id || null},
        ${team_leader_name || null},
        ${team_leader_activist_id || null}
      )
      RETURNING id, title, description, status, category_id, region_id, city_id, team_leader_name, team_leader_activist_id, created_at, updated_at
    `;

    return Response.json({ success: true, campaign: newCampaigns[0] });
  } catch (error) {
    console.error('Create campaign error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: `Failed to create campaign: ${message}` }, { status: 500 });
  }
}
