import { FaUser } from "react-icons/fa";
import { statusTone } from "@/lib/ui.js";
import { ROLE_LABELS, getRoleBadgeColor } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";

export const ROLE_THEME = {
  super_admin: {
    badge: getRoleBadgeColor("super_admin"),
    label: ROLE_LABELS.super_admin,
    Icon: ROLE_ICON_MAP.super_admin,
  },
  admin: {
    badge: getRoleBadgeColor("admin"),
    label: ROLE_LABELS.admin,
    Icon: ROLE_ICON_MAP.admin,
  },
  instructor: {
    badge: getRoleBadgeColor("instructor"),
    label: ROLE_LABELS.instructor,
    Icon: ROLE_ICON_MAP.instructor,
  },
  student: {
    badge: getRoleBadgeColor("student"),
    label: ROLE_LABELS.student,
    Icon: ROLE_ICON_MAP.student,
  },
};

export const DEFAULT_THEME = {
  badge: statusTone.neutral,
  label: "User",
  Icon: FaUser,
};
