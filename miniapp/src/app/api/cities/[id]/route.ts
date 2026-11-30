import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { requireAdmin } from '@/app/api/utils/auth';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;
    const body = await request.json();
    const { name } = body;

    const updated = await sql`
      UPDATE cities SET name = ${name}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING id, name, region_id
    `;

    if (updated.length === 0) return Response.json({ error: 'City not found' }, { status: 404 });
    return Response.json({ success: true, city: updated[0] });
  } catch (error) {
    console.error('Update city error:', error);
    return Response.json({ error: 'Failed to update city' }, { status: 500 });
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

    const deleted = await sql`DELETE FROM cities WHERE id = ${id} RETURNING id`;

    if (deleted.length === 0) return Response.json({ error: 'City not found' }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete city error:', error);
    return Response.json({ error: 'Failed to delete city' }, { status: 500 });
  }
}
