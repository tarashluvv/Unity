export type Role = 'admin' | 'regional_hr' | 'city_hr' | 'regional_manager' | 'hr_manager' | 'view_only' | 'user';

export type PermissionKey = 'can_upload' | 'can_edit' | 'can_delete';

export interface Permissions {
  can_upload: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface UserContext {
  id: number;
  telegram_id: number;
  name: string | null;
  family_name: string | null;
  role: Role;
  permissions: Permissions;
  assigned_region_id: number | null;
  assigned_city_id?: number | null;
}

export interface JWTPayload extends UserContext {
  exp: number;
  iat: number;
}
