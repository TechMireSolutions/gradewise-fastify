import { statusTone } from "../lib/ui.js";

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  admin: "Admin",
  instructor: "Instructor",
  student: "Student",
};

export function getRoleBadgeColor(role) {
  const colors = {
    super_admin: statusTone.purple,
    admin: statusTone.danger,
    instructor: statusTone.info,
    student: statusTone.success,
  };
  return colors[role] || statusTone.neutral;
}

export function getRoleAvatarBg(role) {
  const colors = {
    super_admin: "from-purple-600 to-violet-600",
    admin: "from-red-700 to-rose-700",
    instructor: "from-indigo-500 to-indigo-600",
    student: "from-emerald-700 to-teal-700",
  };
  return colors[role] || "from-indigo-600 to-violet-700";
}

export function formatRole(role) {
  if (!role) return "Unknown";
  if (ROLE_LABELS[role]) return ROLE_LABELS[role];
  return role
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
