import { rolesFrom, type Role } from "../constants/roles.js";
import { authenticate } from "./authenticate.js";
import { authorize } from "./authorize.js";

/**
 * `preHandler` lists for protected routes. Each call returns a new array on
 * purpose: the rate-limit plugin appends its hook to a route's array, so a
 * shared one would apply that route's limit to every other route using it.
 *
 * A guard lets in its role and every role above it. Services still check whose
 * data it is.
 */
const signedInAs = (minimum: Role) => [authenticate, authorize(...rolesFrom(minimum))];

export const requireSignIn = () => [authenticate];
export const requireStudent = () => signedInAs("student");
export const requireInstructor = () => signedInAs("instructor");
export const requireAdmin = () => signedInAs("admin");
export const requireSuperAdmin = () => signedInAs("super_admin");
