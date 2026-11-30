import sql from '@/app/api/utils/sql';
import { NextRequest } from 'next/server';
import { requireAuth, requireAdmin, isAuthResponse } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const entityType = searchParams.get('entityType');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    let query = `
      SELECT 
        al.*,
        u.name as user_name,
        u.telegram_id
      FROM activity_log al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (userId) {
      query += ` AND al.user_id = $${paramIndex}`;
      params.push(userId);
      paramIndex++;
    }

    if (entityType) {
      query += ` AND al.entity_type = $${paramIndex}`;
      params.push(entityType);
      paramIndex++;
    }

    query += ` ORDER BY al.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const logs = await sql(query, params);

    return Response.json({ logs, success: true });
  } catch (error) {
    console.error('Error fetching activity log:', error);
    return Response.json({ error: 'Failed to fetch activity log' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const body = await request.json();
    const { action, entityType, entityId, details } = body;
    // Use the authenticated user's id — never trust the body's userId
    const userId = auth.userId;

    const ipAddress =
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    const result = await sql`
      INSERT INTO activity_log (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
      VALUES (${userId}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(details)}, ${ipAddress}, ${userAgent})
      RETURNING *
    `;

    return Response.json({ log: result[0], success: true });
  } catch (error) {
    console.error('Error creating activity log:', error);
    return Response.json({ error: 'Failed to create activity log' }, { status: 500 });
  }
}
