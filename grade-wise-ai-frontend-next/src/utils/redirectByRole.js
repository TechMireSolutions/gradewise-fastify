import { getDashboardRoles } from "../config/roles.js";

/** The first part of the address of a role's pages. */
const sectionOf = (role) => role.replace("_", "-");
const DASHBOARD_ROLES = getDashboardRoles("super_admin");

export const getDestinationRoute = (role) =>
  DASHBOARD_ROLES.includes(role) ? `/${sectionOf(role)}/dashboard` : "/profile";

/** The role whose dashboard `pathname` belongs to. Shared pages such as the profile count as the user's own. */
export const getActiveDashboardRole = (role, pathname) =>
  getDashboardRoles(role).find((lower) => pathname?.split("/")[1] === sectionOf(lower)) ?? role;

/** Sections each role may return to after signing in. */
const sectionsFor = (role) => [...getDashboardRoles(role).map(sectionOf), "profile"];

/**
 * Returns `target` as a path when it is a page of this site inside one of the
 * sections, otherwise null. `target` comes from the URL, so it is untrusted.
 */
const pathInSections = (target, sections) => {
  if (typeof target !== "string" || !target.startsWith("/")) return null;
  const base = "http://app.invalid";
  try {
    const url = new URL(target, base);
    const isAllowed = url.origin === base && sections.includes(url.pathname.split("/")[1]);
    return isAllowed ? url.pathname + url.search : null;
  } catch {
    return null;
  }
};

/** Login page address that brings the user back to `currentPath` afterwards. */
export const getLoginPath = (currentPath) => {
  const next = pathInSections(currentPath, sectionsFor("super_admin"));
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
};

/** Where to go after signing in: the page asked for if this role may open it, else the dashboard. */
export const getPostLoginRoute = (
  role,
  search = typeof window === "undefined" ? "" : window.location.search
) =>
  pathInSections(new URLSearchParams(search).get("next"), sectionsFor(role)) ??
  getDestinationRoute(role);
