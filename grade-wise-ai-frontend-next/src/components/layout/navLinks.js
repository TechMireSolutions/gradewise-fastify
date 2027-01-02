import { getActiveDashboardRole, getDestinationRoute } from "../../utils/redirectByRole.js";
import { getInstitutesPath } from "../../utils/institutes.js";
import { ROLE_LABELS } from "../../utils/roleDisplay.js";

export { ROLE_LABELS };

/** On wide screens this is in the account menu, not in the header. */
export const PROFILE_LINK = { id: "profile", name: "Profile", shortName: "Profile", href: "/profile", iconKey: "user" };

export function getBrandHref(user) {
  if (!user?.role) return "/";
  return getDestinationRoute(user.role);
}

/**
 * The menu of the dashboard the user is in, which may be that of a lower role. `institutes` are
 * those where the user works: only then does the instructor menu lead to them.
 */
export function getNavItems(user, pathname, institutes = []) {
  if (!user) {
    return [
      { id: "home", name: "Home", shortName: "Home", href: "/", iconKey: "home" },
      { id: "login", name: "Login", shortName: "Login", href: "/login", iconKey: "user" },
      { id: "signup", name: "Sign Up", shortName: "Sign Up", href: "/signup", iconKey: "signup" },
    ];
  }

  switch (getActiveDashboardRole(user.role, pathname)) {
    case "super_admin":
    case "admin":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/admin/dashboard", iconKey: "dashboard" },
        { id: "users", name: "Users", shortName: "Users", href: "/admin/users", iconKey: "users" },
        { id: "institutes", name: "Institutes", shortName: "Institutes", href: "/admin/institutes", iconKey: "institutes" },
        { id: "analytics", name: "Analytics", shortName: "Analytics", href: "/admin/analytics", iconKey: "chart" },
        { id: "api-config", name: "AI Keys", shortName: "AI Keys", href: "/admin/api-config", iconKey: "key" },
        { id: "system", name: "System", shortName: "System", href: "/admin/system", iconKey: "health" },
        PROFILE_LINK,
      ];
    case "instructor":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/instructor/dashboard", iconKey: "dashboard" },
        { id: "assessments", name: "Assessments", shortName: "Exams", href: "/instructor/assessments", iconKey: "assessments" },
        { id: "create", name: "Create", shortName: "Create", href: "/instructor/assessments/create", iconKey: "plus" },
        { id: "students", name: "Students", shortName: "Students", href: "/instructor/students", iconKey: "students" },
        { id: "analytics", name: "Analytics", shortName: "Analytics", href: "/instructor/analytics", iconKey: "chart" },
        ...(institutes.length > 0
          ? [{
              id: "institutes",
              name: institutes.length === 1 ? "Institute" : "Institutes",
              shortName: "Institute",
              href: getInstitutesPath(institutes),
              iconKey: "institutes",
            }]
          : []),
        PROFILE_LINK,
      ];
    case "student":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/student/dashboard", iconKey: "dashboard" },
        { id: "analytics", name: "My Results", shortName: "Results", href: "/student/analytics", iconKey: "chart" },
        PROFILE_LINK,
      ];
    default:
      return [PROFILE_LINK];
  }
}

/** The form to create or edit an assessment has a bar of its own at the bottom of the screen. */
const PAGES_WITH_OWN_BAR = /^\/instructor\/assessments\/(create|[^/]+\/edit)$/;

/** The links at the bottom of a phone's screen. Without any, the navigation is not shown. */
export function getBottomNavItems(user, pathname) {
  if (!user || PAGES_WITH_OWN_BAR.test(pathname)) return [];

  const allItems = getNavItems(user, pathname);
  switch (getActiveDashboardRole(user.role, pathname)) {
    case "instructor":
      return allItems.filter((item) =>
        ["dashboard", "assessments", "create", "students"].includes(item.id)
      );
    default:
      return allItems.slice(0, 5);
  }
}

export function isActiveNavPath(pathname, href) {
  if (!pathname) return false;
  if (pathname === href) return true;
  if (href === "/") return false;
  if (
    href === "/instructor/assessments" &&
    pathname === "/instructor/assessments/create"
  ) {
    return false;
  }
  return pathname.startsWith(`${href}/`);
}
