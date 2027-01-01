import { getActiveDashboardRole, getDestinationRoute } from "../../utils/redirectByRole.js";
import { getInstitutesPath } from "../../utils/institutes.js";
import { ROLE_LABELS } from "../../utils/roleDisplay.js";

export { ROLE_LABELS };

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

  const profileLink = {
    id: "profile",
    name: "Profile",
    shortName: "Profile",
    href: "/profile",
    iconKey: "user",
  };

  switch (getActiveDashboardRole(user.role, pathname)) {
    case "super_admin":
      return [
        { id: "overview", name: "Overview", shortName: "Overview", href: "/super-admin/dashboard", iconKey: "dashboard" },
        { id: "users", name: "Users", shortName: "Users", href: "/super-admin/users", iconKey: "users" },
        { id: "api-config", name: "AI Keys", shortName: "AI Keys", href: "/super-admin/api-config", iconKey: "key" },
        { id: "analytics", name: "Analytics", shortName: "Analytics", href: "/super-admin/analytics", iconKey: "chart" },
        { id: "system", name: "System", shortName: "System", href: "/super-admin/system", iconKey: "health" },
        profileLink,
      ];
    case "admin":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/admin/dashboard", iconKey: "dashboard" },
        { id: "institutes", name: "Institutes", shortName: "Institutes", href: "/admin/institutes", iconKey: "institutes" },
        { id: "analytics", name: "Analytics", shortName: "Analytics", href: "/admin/analytics", iconKey: "chart" },
        profileLink,
      ];
    case "instructor":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/instructor/dashboard", iconKey: "dashboard" },
        { id: "assessments", name: "Assessments", shortName: "Exams", href: "/instructor/assessments", iconKey: "assessments" },
        { id: "create", name: "Create", shortName: "Create", href: "/instructor/assessments/create", iconKey: "plus" },
        { id: "students", name: "Students", shortName: "Students", href: "/instructor/students", iconKey: "students" },
        ...(institutes.length > 0
          ? [{
              id: "institutes",
              name: institutes.length === 1 ? "Institute" : "Institutes",
              shortName: "Institute",
              href: getInstitutesPath(institutes),
              iconKey: "institutes",
            }]
          : []),
        profileLink,
      ];
    case "student":
      return [
        { id: "dashboard", name: "Dashboard", shortName: "Dashboard", href: "/student/dashboard", iconKey: "dashboard" },
        { id: "analytics", name: "My Results", shortName: "Results", href: "/student/analytics", iconKey: "chart" },
        profileLink,
      ];
    default:
      return [profileLink];
  }
}

export function getBottomNavItems(user, pathname) {
  if (!user) return [];

  const allItems = getNavItems(user, pathname);
  switch (getActiveDashboardRole(user.role, pathname)) {
    case "super_admin":
      return allItems.filter((item) =>
        ["overview", "users", "api-config", "analytics", "system"].includes(item.id)
      );
    case "instructor":
      return allItems.filter((item) =>
        ["dashboard", "assessments", "create", "students"].includes(item.id)
      );
    case "admin":
    case "student":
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
