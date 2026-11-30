import { UserContext, Role, PermissionKey } from '@/types/auth';
import { forbidden, unauthorized } from '@/lib/errors';
import sql from '@/app/api/utils/sql';

export function isAdmin(user: UserContext | null | undefined): boolean {
  return user?.role === 'admin';
}

export function isRegionalHR(user: UserContext | null | undefined): boolean {
  return user?.role === 'regional_hr' || user?.role === 'regional_manager';
}

export function isCityHR(user: UserContext | null | undefined): boolean {
  return user?.role === 'city_hr' || user?.role === 'hr_manager';
}

export function isAnyHR(user: UserContext | null | undefined): boolean {
  return isRegionalHR(user) || isCityHR(user);
}

/**
 * Require user to have a specific role
 */
export function requireRole(user: UserContext | null, allowedRoles: Role[]): Response | null {
  if (!user) return unauthorized();
  if (!allowedRoles.includes(user.role)) {
    return forbidden(`This action requires one of these roles: ${allowedRoles.join(', ')}`);
  }
  return null;
}

/**
 * Require user to have a specific permission
 */
export function requirePermission(
  user: UserContext | null,
  permission: PermissionKey
): Response | null {
  if (!user) return unauthorized();
  if (!user.permissions?.[permission]) {
    return forbidden(`You do not have permission to ${permission.replace('can_', '')}`);
  }
  return null;
}

export function rejectViewOnlyWrites(user: UserContext | null): Response | null {
  if (!user) return unauthorized();
  if (user.role === 'view_only') return forbidden('View-only users cannot perform write operations');
  return null;
}

/**
 * Enforce regional scope. Returns region_id to filter by, or null if full access.
 */
export function enforceRegionScope(user: UserContext): number | null {
  if (isRegionalHR(user) && user.assigned_region_id) return user.assigned_region_id;
  if (isCityHR(user) && user.assigned_region_id) return user.assigned_region_id;
  return null;
}

export function enforceCityScope(user: UserContext): number | null {
  if (isCityHR(user) && user.assigned_city_id) return user.assigned_city_id;
  return null;
}

export function canManageActivistsEvents(user: UserContext | null | undefined): boolean {
  if (!user) return false;
  return isAdmin(user) || isRegionalHR(user) || isCityHR(user);
}

export function canManageFiles(user: UserContext | null | undefined): boolean {
  return isAdmin(user);
}

export async function canAccessCity(user: UserContext, cityId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (isCityHR(user)) return Number(user.assigned_city_id) === Number(cityId);
  if (isRegionalHR(user)) {
    if (!user.assigned_region_id) return false;
    const rows = await sql`SELECT region_id FROM cities WHERE id = ${cityId} LIMIT 1`;
    return rows.length > 0 && Number(rows[0].region_id) === Number(user.assigned_region_id);
  }
  return false;
}

export async function canAccessRegion(user: UserContext, regionId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (isRegionalHR(user) || isCityHR(user)) return Number(user.assigned_region_id) === Number(regionId);
  return false;
}

export async function canEditFile(user: UserContext, _fileId: number): Promise<boolean> {
  return isAdmin(user);
}

export async function canDeleteFile(user: UserContext, _fileId: number): Promise<boolean> {
  return isAdmin(user);
}

export function isHRManager(user: UserContext): boolean {
  return isAnyHR(user) || user.role === 'hr_manager';
}

export async function canManageCity(user: UserContext, cityId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (isCityHR(user)) return Number(user.assigned_city_id) === Number(cityId);
  if (isRegionalHR(user)) {
    const rows = await sql`SELECT region_id FROM cities WHERE id = ${cityId} LIMIT 1`;
    return rows.length > 0 && Number(rows[0].region_id) === Number(user.assigned_region_id);
  }
  return false;
}

export async function getManagedCities(user: UserContext): Promise<number[]> {
  if (isAdmin(user)) {
    const cities = await sql`SELECT id FROM cities`;
    return cities.map((c: any) => Number(c.id));
  }
  if (isCityHR(user) && user.assigned_city_id) return [Number(user.assigned_city_id)];
  if (isRegionalHR(user) && user.assigned_region_id) {
    const cities = await sql`SELECT id FROM cities WHERE region_id = ${user.assigned_region_id}`;
    return cities.map((c: any) => Number(c.id));
  }
  const assignments = await sql`SELECT city_id FROM city_hr_managers WHERE user_id = ${user.id}`.catch(() => []);
  return (assignments as any[]).map((a) => Number(a.city_id));
}

export async function canViewCategory(user: UserContext, categoryId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (!isHRManager(user)) return true;
  const access = await sql`
    SELECT can_view FROM category_access WHERE category_id = ${categoryId} AND user_id = ${user.id}
  `.catch(() => [] as any[]);
  return access.length > 0 && access[0].can_view === true;
}

export async function canEditCategory(user: UserContext, categoryId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (!isHRManager(user)) return false;
  const access = await sql`
    SELECT can_edit FROM category_access WHERE category_id = ${categoryId} AND user_id = ${user.id}
  `.catch(() => [] as any[]);
  return access.length > 0 && access[0].can_edit === true;
}

export async function canDeleteCategory(user: UserContext, categoryId: number): Promise<boolean> {
  if (isAdmin(user)) return true;
  if (!isHRManager(user)) return false;
  const access = await sql`
    SELECT can_delete FROM category_access WHERE category_id = ${categoryId} AND user_id = ${user.id}
  `.catch(() => [] as any[]);
  return access.length > 0 && access[0].can_delete === true;
}

export async function getViewableCategories(user: UserContext): Promise<number[]> {
  if (isAdmin(user) || !isHRManager(user)) {
    const categories = await sql`SELECT id FROM categories`.catch(() => [] as any[]);
    return (categories as any[]).map((c) => Number(c.id));
  }
  const access = await sql`
    SELECT category_id FROM category_access WHERE user_id = ${user.id} AND can_view = true
  `.catch(() => [] as any[]);
  return (access as any[]).map((a) => Number(a.category_id));
}
