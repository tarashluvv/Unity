import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken, requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;

    const campaigns = await sql`
      SELECT id, title, description, status, category_id, region_id, city_id, team_leader_name, team_leader_activist_id, created_at, updated_at
      FROM campaigns WHERE id = ${id}
    `;

    if (campaigns.length === 0) {
      return Response.json({ error: 'Campaign not found' }, { status: 404 });
    }

    return Response.json({ success: true, campaign: campaigns[0] });
  } catch (error) {
    console.error('Get campaign error:', error);
    return Response.json({ error: 'Failed to fetch campaign' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;
    const body = await request.json();
    const { title, description, status } = body;

    const updated = await sql`
      UPDATE campaigns
      SET title = COALESCE(${title}, title),
          description = COALESCE(${description}, description),
          status = COALESCE(${status}, status),
          city_id = COALESCE(${body.city_id || null}, city_id),
          team_leader_name = COALESCE(${body.team_leader_name || null}, team_leader_name),
          team_leader_activist_id = COALESCE(${body.team_leader_activist_id || null}, team_leader_activist_id),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING id, title, description, status, category_id, region_id, city_id, team_leader_name, team_leader_activist_id, created_at, updated_at
    `;

    if (updated.length === 0)
      return Response.json({ error: 'Campaign not found' }, { status: 404 });
    return Response.json({ success: true, campaign: updated[0] });
  } catch (error) {
    console.error('Update campaign error:', error);
    return Response.json({ error: 'Failed to update campaign' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;

    const deleted = await sql`DELETE FROM campaigns WHERE id = ${id} RETURNING id`;

    if (deleted.length === 0)
      return Response.json({ error: 'Campaign not found' }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete campaign error:', error);
    return Response.json({ error: 'Failed to delete campaign' }, { status: 500 });
  }
}
