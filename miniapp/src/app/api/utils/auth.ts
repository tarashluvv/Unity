import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { UserContext, Role, Permissions } from '@/types/auth';

export interface AuthUser {
  userId: number;
  telegramId: number;
  role?: string;
  permissions?: Permissions;
  assigned_region_id?: number | null;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is not set');
  return secret;
}

export function getUserFromToken(request: NextRequest): AuthUser | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, getJwtSecret()) as AuthUser;
  } catch {
    return null;
  }
}

/**
 * Verify token and fetch full user context from database
 * Returns UserContext with current role, permissions, and assigned_region_id
 */
export async function verifyToken(token: string | null | undefined): Promise<UserContext | null> {
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;

    // Fetch current user data from DB (role/permissions may have changed since token issued)
    const users = await sql`
      SELECT id, telegram_id, name, family_name, role, permissions, assigned_region_id, assigned_city_id
      FROM users
      WHERE id = ${decoded.userId}
      LIMIT 1
    `;

    if (users.length === 0) return null;

    const user = users[0];

    // Parse permissions from JSONB
    const permissions =
      typeof user.permissions === 'string' ? JSON.parse(user.permissions) : user.permissions;

    return {
      id: user.id,
      telegram_id: user.telegram_id,
      name: user.name,
      family_name: user.family_name,
      role: (user.role ?? 'user') as Role,
      permissions: permissions ?? { can_upload: true, can_edit: true, can_delete: false },
      assigned_region_id: user.assigned_region_id,
      assigned_city_id: user.assigned_city_id ?? null,
    };
  } catch {
    return null;
  }
}

export function requireAuth(request: NextRequest): AuthUser | Response {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  return user;
}

// Looks up the current role from the DB — safe even if the JWT predates role being added
export async function requireAdmin(request: NextRequest): Promise<Response | null> {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  // Always verify current role from DB — never trust the token alone,
  // because the role may have been changed in the DB since the token was issued.
  const rows = await sql`SELECT role FROM users WHERE id = ${user.userId} LIMIT 1`;
  if (!rows.length || rows[0].role !== 'admin') {
    return Response.json({ error: 'Forbidden: admin access required' }, { status: 403 });
  }
  return null;
}

export function isAuthResponse(val: AuthUser | Response): val is Response {
  return val instanceof Response;
}

/**
 * Extract bearer token from request and return full UserContext from DB.
 * Convenience wrapper around verifyToken for use in API routes.
 */
export async function getUser(request: NextRequest): Promise<UserContext | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  return verifyToken(token);
}
