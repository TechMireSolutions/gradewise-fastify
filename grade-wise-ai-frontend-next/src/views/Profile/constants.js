import { FaUser } from "react-icons/fa";
import { statusTone } from "@/lib/ui.js";
import { ROLE_LABELS, getRoleBadgeColor } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";

export const ROLE_THEME = {
  super_admin: {
    gradient: "from-violet-600 via-violet-600 to-indigo-700",
    darkGradient: "dark:from-violet-700 dark:via-violet-700 dark:to-indigo-800",
    badge: getRoleBadgeColor("super_admin"),
    label: ROLE_LABELS.super_admin,
    Icon: ROLE_ICON_MAP.super_admin,
  },
  admin: {
    gradient: "from-rose-500 via-rose-500 to-violet-600",
    darkGradient: "dark:from-rose-600 dark:via-rose-700 dark:to-violet-800",
    badge: getRoleBadgeColor("admin"),
    label: ROLE_LABELS.admin,
    Icon: ROLE_ICON_MAP.admin,
  },
  instructor: {
    gradient: "from-indigo-500 via-indigo-600 to-violet-600",
    darkGradient: "dark:from-indigo-600 dark:via-indigo-700 dark:to-violet-800",
    badge: getRoleBadgeColor("instructor"),
    label: ROLE_LABELS.instructor,
    Icon: ROLE_ICON_MAP.instructor,
  },
  student: {
    gradient: "from-emerald-500 via-emerald-500 to-indigo-600",
    darkGradient: "dark:from-emerald-600 dark:via-emerald-700 dark:to-indigo-800",
    badge: getRoleBadgeColor("student"),
    label: ROLE_LABELS.student,
    Icon: ROLE_ICON_MAP.student,
  },
};

export const DEFAULT_THEME = {
  gradient: "from-indigo-600 to-violet-600",
  darkGradient: "dark:from-indigo-600 dark:to-violet-700",
  badge: statusTone.neutral,
  label: "User",
  Icon: FaUser,
};
