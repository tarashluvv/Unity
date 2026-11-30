import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';

/**
 * GET /api/campaigns/[id]/participants
 * Get campaign participants
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  try {
    const participants = await sql`
      SELECT 
        cp.*,
        a.full_name as activist_name,
        a.phone as activist_phone,
        a.email as activist_email,
        a.position as activist_position,
        u.name as added_by_name
      FROM campaign_participants cp
      JOIN activists a ON cp.activist_id = a.id
      LEFT JOIN users u ON cp.added_by = u.id
      WHERE cp.campaign_id = ${id}
      ORDER BY cp.added_at DESC
    `;

    return Response.json({ participants });
  } catch (error) {
    console.error('Error fetching participants:', error);
    return Response.json({ error: 'Failed to fetch participants' }, { status: 500 });
  }
}

/**
 * POST /api/campaigns/[id]/participants
 * Add participant to campaign
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) {
    return unauthorized();
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const { activist_id, role } = body;

    if (!activist_id) {
      return badRequest('Activist ID is required');
    }

    // Check if activist exists
    const activist = await sql`SELECT id FROM activists WHERE id = ${activist_id}`;
    if (activist.length === 0) {
      return badRequest('Activist not found');
    }

    // Check if already a participant
    const existing = await sql`
      SELECT id FROM campaign_participants 
      WHERE campaign_id = ${id} AND activist_id = ${activist_id}
    `;
    if (existing.length > 0) {
      return Response.json({ error: 'Activist is already a participant' }, { status: 409 });
    }

    const result = await sql`
      INSERT INTO campaign_participants (campaign_id, activist_id, role, added_by)
      VALUES (${id}, ${activist_id}, ${role || 'participant'}, ${user.id})
      RETURNING *
    `;

    return Response.json({ participant: result[0] }, { status: 201 });
  } catch (error) {
    console.error('Error adding participant:', error);
    return Response.json({ error: 'Failed to add participant' }, { status: 500 });
  }
}

/**
 * DELETE /api/campaigns/[id]/participants
 * Remove participant from campaign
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
  const searchParams = request.nextUrl.searchParams;
  const activistId = searchParams.get('activist_id');

  if (!activistId) {
    return badRequest('activist_id parameter is required');
  }

  try {
    const result = await sql`
      DELETE FROM campaign_participants 
      WHERE campaign_id = ${id} AND activist_id = ${activistId}
      RETURNING id
    `;

    if (result.length === 0) {
      return Response.json({ error: 'Participant not found' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error removing participant:', error);
    return Response.json({ error: 'Failed to remove participant' }, { status: 500 });
  }
}
