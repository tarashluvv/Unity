import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { verifyToken } from '@/app/api/utils/auth';
import { canDeleteFile } from '@/lib/permissions';
import { unauthorized, forbidden, notFound } from '@/lib/errors';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) return unauthorized();

    const { id } = await params;
    const fileId = parseInt(id);
    if (isNaN(fileId)) return Response.json({ error: 'Invalid file ID' }, { status: 400 });

    const files = await sql`
      SELECT f.*, u.name as uploader_name, u.family_name as uploader_family_name
      FROM files f
      LEFT JOIN users u ON f.user_id = u.id
      WHERE f.id = ${fileId}
      LIMIT 1
    `;

    if (files.length === 0) return notFound('File not found');

    return Response.json({ success: true, file: files[0] });
  } catch (error) {
    console.error('Get file error:', error);
    return Response.json({ error: 'Failed to fetch file' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);

    if (!user) {
      return unauthorized();
    }

    const { id } = await params;
    const fileId = parseInt(id);

    if (isNaN(fileId)) {
      return Response.json({ error: 'Invalid file ID' }, { status: 400 });
    }

    // Check if user can delete this file
    const hasPermission = await canDeleteFile(user, fileId);
    if (!hasPermission) {
      return forbidden('You do not have permission to delete this file');
    }

    // Delete the file
    const result = await sql`
      DELETE FROM files
      WHERE id = ${fileId}
      RETURNING id
    `;

    if (result.length === 0) {
      return notFound('File not found');
    }

    // Log the delete activity
    const ipAddress =
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';

    await sql`
      INSERT INTO activity_log (user_id, action, entity_type, entity_id, details, ip_address)
      VALUES (
        ${user.id}, 
        'delete', 
        'file', 
        ${fileId}, 
        ${JSON.stringify({ deleted_by_role: user.role })},
        ${ipAddress}
      )
    `;

    return Response.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    console.error('Delete file error:', error);
    return Response.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
