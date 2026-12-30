import { ADMIN_ROLES, INSTRUCTOR_ROLES, SUPER_ADMIN_ROLES } from "../constants/roles.js";
import { authenticate } from "./authenticate.js";
import { authorize } from "./authorize.js";

/**
 * `preHandler` lists for protected routes. Each call returns a new array on
 * purpose: the rate-limit plugin appends its hook to a route's array, so a
 * shared one would apply that route's limit to every other route using it.
 */
const signedInAs = (...roles: string[]) => [authenticate, authorize(...roles)];

export const requireSignIn = () => [authenticate];
export const requireStudent = () => signedInAs("student");
export const requireInstructor = () => signedInAs(...INSTRUCTOR_ROLES);
export const requireAdmin = () => signedInAs(...ADMIN_ROLES);
export const requireSuperAdmin = () => signedInAs(...SUPER_ADMIN_ROLES);
