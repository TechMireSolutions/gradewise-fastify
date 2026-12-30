/** Role groups used for page access and forms. Labels and colors are in utils/roleDisplay.js. */
export const ADMIN_ROLES = ["admin", "super_admin"];

/** Everyone who can author and manage assessments. */
export const STAFF_ROLES = ["instructor", ...ADMIN_ROLES];

/** Roles an administrator may give to an account. */
export const ASSIGNABLE_ROLES = ["admin", "instructor", "student"];
