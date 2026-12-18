import type { UserRole } from '@/types';

const ALLOWED_ADMIN_ROLES: readonly UserRole[] = ['admin', 'manager'];

export function isAllowedAdminRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && ALLOWED_ADMIN_ROLES.includes(role));
}
