import { statusTone } from "../lib/ui.js";

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  admin: "Admin",
  instructor: "Instructor",
  student: "Student",
};

/** A role is not a status, so every role has the same quiet badge. The label tells them apart. */
export const getRoleBadgeColor = () => statusTone.neutral;

export function formatRole(role) {
  if (!role) return "Unknown";
  if (ROLE_LABELS[role]) return ROLE_LABELS[role];
  return role
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
