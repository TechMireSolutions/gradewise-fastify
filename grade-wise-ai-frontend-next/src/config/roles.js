/** Lowest first. Each role can do everything the roles before it can. Labels and colors are in utils/roleDisplay.js. */
const ROLE_ORDER = ["student", "instructor", "admin", "super_admin"];

/** Whether `role` is `minimum` or higher. The server checks every request as well. */
export const hasRole = (role, minimum) =>
  ROLE_ORDER.includes(minimum) && ROLE_ORDER.indexOf(role) >= ROLE_ORDER.indexOf(minimum);

/** The roles whose dashboards `role` may use, its own first. Admins and the super admin share one. */
export const getDashboardRoles = (role) =>
  ROLE_ORDER.filter((lower) => hasRole(role, lower) && !(role === "super_admin" && lower === "admin")).reverse();

/** Roles an account may be given. The super admin role is only handed over. */
export const ASSIGNABLE_ROLES = ["admin", "instructor", "student"];

/** Those that someone with `role` may give. Only the super admin makes admins. */
export const getAssignableRoles = (role) =>
  hasRole(role, "admin") ? ASSIGNABLE_ROLES.filter((given) => given !== "admin" || role === "super_admin") : [];
