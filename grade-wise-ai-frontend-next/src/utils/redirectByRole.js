export const getDestinationRoute = (role) => {
  switch (role) {
    case "super_admin":
      return "/super-admin/dashboard";
    case "admin":
      return "/admin/dashboard";
    case "instructor":
      return "/instructor/dashboard";
    case "student":
      return "/student/dashboard";
    default:
      return "/profile";
  }
};

/** Sections each role may return to after signing in. */
const ROLE_SECTIONS = {
  super_admin: ["super-admin", "admin", "instructor", "profile"],
  admin: ["admin", "instructor", "profile"],
  instructor: ["instructor", "profile"],
  student: ["student", "profile"],
};
const ALL_SECTIONS = [...new Set(Object.values(ROLE_SECTIONS).flat())];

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
  const next = pathInSections(currentPath, ALL_SECTIONS);
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
};

/** Where to go after signing in: the page asked for if this role may open it, else the dashboard. */
export const getPostLoginRoute = (
  role,
  search = typeof window === "undefined" ? "" : window.location.search
) =>
  pathInSections(new URLSearchParams(search).get("next"), ROLE_SECTIONS[role] ?? []) ??
  getDestinationRoute(role);

export const redirectByRole = (role, navigate) => {
  navigate(getDestinationRoute(role));
};

