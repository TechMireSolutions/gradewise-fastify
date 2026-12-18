export const INSTRUCTOR_ROLES = ["instructor", "admin", "super_admin"] as const;
export const ADMIN_ROLES = ["admin", "super_admin"] as const;
export const SUPER_ADMIN_ROLES = ["super_admin"] as const;

export type InstructorRole = (typeof INSTRUCTOR_ROLES)[number];
export type AdminRole = (typeof ADMIN_ROLES)[number];

export function isAdminRole(role: string): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isInstructorRole(role: string): boolean {
  return (INSTRUCTOR_ROLES as readonly string[]).includes(role);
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
