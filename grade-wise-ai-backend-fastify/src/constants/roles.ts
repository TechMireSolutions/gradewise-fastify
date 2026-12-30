import { roleEnum } from "../db/schema.js";

export const ROLES = roleEnum.enumValues;

/** Roles a new account may start with. Super admin is only granted by a role change. */
export const ASSIGNABLE_ROLES = ["admin", "instructor", "student"] as const;

export const INSTRUCTOR_ROLES = ["instructor", "admin", "super_admin"] as const;
export const ADMIN_ROLES = ["admin", "super_admin"] as const;
export const SUPER_ADMIN_ROLES = ["super_admin"] as const;

export function isAdminRole(role: string): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

/**
 * Role hierarchy guard shared by every role-management endpoint.
 *
 * - Only super admins may grant the super_admin role.
 * - Only super admins may modify (or demote) an existing super admin.
 * - Admins may manage admin/instructor/student roles.
 */
export function canChangeUserRole(
  requesterRole: string,
  targetRole: string,
  newRole: string
): boolean {
  if (!isAdminRole(requesterRole)) return false;
  if (requesterRole === "super_admin") return true;
  return targetRole !== "super_admin" && newRole !== "super_admin";
}
