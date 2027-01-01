import { roleEnum } from "../db/schema.js";

export const ROLES = roleEnum.enumValues;

/** Roles a new account may start with. `canGiveRole` decides who may give which. */
export const ASSIGNABLE_ROLES = ["admin", "instructor", "student"] as const;

export type Role = (typeof ROLES)[number];

/** Lowest first. Each role can do everything the roles before it can. */
const ROLE_ORDER: readonly Role[] = ["student", "instructor", "admin", "super_admin"];

/** The given role and every role above it. */
export const rolesFrom = (minimum: Role): readonly Role[] => ROLE_ORDER.slice(ROLE_ORDER.indexOf(minimum));

/** Whether `role` is `minimum` or higher. An unknown role has no access. */
export function hasRole(role: string, minimum: Role): boolean {
  return (rolesFrom(minimum) as readonly string[]).includes(role);
}

/** Admins and super admins, who may manage every instructor's work. */
export const isAdminRole = (role: string): boolean => hasRole(role, "admin");

/**
 * Whether one person may change, stop or start another person's account. Admins manage instructors
 * and students; only the super admin manages admins. Nobody manages the super admin, so nobody
 * manages themselves either.
 */
export function canManageAccount(requesterRole: string, targetRole: string): boolean {
  if (targetRole === "super_admin") return false;
  return requesterRole === "super_admin" || (isAdminRole(requesterRole) && !isAdminRole(targetRole));
}

/** Whether someone may create an account with this role, or give it to one they manage. Super admin is only handed over. */
export const canGiveRole = (requesterRole: string, role: string): boolean => canManageAccount(requesterRole, role);
