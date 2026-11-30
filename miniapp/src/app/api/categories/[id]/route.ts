import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { requireAdmin } from '@/app/api/utils/auth';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const { id } = await params;
    const body = await request.json();
    const { name, type } = body;

    const updated = await sql`
      UPDATE categories
      SET name = COALESCE(${name}, name),
          type = COALESCE(${type}, type)
      WHERE id = ${id}
      RETURNING id, name, type, created_at
    `;

    if (updated.length === 0) {
      return Response.json({ error: 'Category not found' }, { status: 404 });
    }

    return Response.json({ success: true, category: updated[0] });
  } catch (error) {
    console.error('Update category error:', error);
    return Response.json({ error: 'Failed to update category' }, { status: 500 });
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

    const deleted = await sql`DELETE FROM categories WHERE id = ${id} RETURNING id`;

    if (deleted.length === 0) {
      return Response.json({ error: 'Category not found' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete category error:', error);
    return Response.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}
