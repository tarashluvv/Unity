import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { requireAdmin, verifyToken } from '@/app/api/utils/auth';
import { unauthorized } from '@/lib/errors';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) return unauthorized();

    const { id } = await params;
    const regions = await sql`SELECT * FROM regions WHERE id = ${id} LIMIT 1`;
    if (regions.length === 0) {
      return Response.json({ success: false, error: 'Region not found' }, { status: 404 });
    }
    return Response.json({ success: true, region: regions[0] });
  } catch (error) {
    console.error('Get region error:', error);
    return Response.json({ error: 'Failed to fetch region' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;
    const body = await request.json();
    const { name } = body;

    const updated = await sql`
      UPDATE regions SET name = ${name}
      WHERE id = ${id}
      RETURNING id, name, category_id
    `;

    if (updated.length === 0) return Response.json({ error: 'Region not found' }, { status: 404 });
    return Response.json({ success: true, region: updated[0] });
  } catch (error) {
    console.error('Update region error:', error);
    return Response.json({ error: 'Failed to update region' }, { status: 500 });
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

    const deleted = await sql`DELETE FROM regions WHERE id = ${id} RETURNING id`;

    if (deleted.length === 0) return Response.json({ error: 'Region not found' }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete region error:', error);
    return Response.json({ error: 'Failed to delete region' }, { status: 500 });
  }
}
