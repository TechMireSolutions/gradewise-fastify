/** Lowest first. Each role can do everything the roles before it can. Labels and colors are in utils/roleDisplay.js. */
const ROLE_ORDER = ["student", "instructor", "admin", "super_admin"];

/** Whether `role` is `minimum` or higher. The server checks every request as well. */
export const hasRole = (role, minimum) =>
  ROLE_ORDER.includes(minimum) && ROLE_ORDER.indexOf(role) >= ROLE_ORDER.indexOf(minimum);

/** The roles whose dashboards `role` may use, its own first. */
export const getDashboardRoles = (role) => ROLE_ORDER.filter((lower) => hasRole(role, lower)).reverse();

/** Roles an administrator may give to an account. */
export const ASSIGNABLE_ROLES = ["admin", "instructor", "student"];
