import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import {
  FaChalkboardTeacher,
  FaCheckCircle,
  FaCrown,
  FaUserGraduate,
  FaUsers,
} from "react-icons/fa";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

/** User counts by role. With `onSelectRole`, each role's card also filters the list. */
export default function UserStatsGrid({ stats, totalUsers, activeRole = "", onSelectRole }) {
  const cards = [
    { value: totalUsers, label: "Total Users", icon: FaUsers, tone: "indigo", role: "" },
    ...(stats.super_admin !== undefined && stats.super_admin > 0
      ? [{ value: stats.super_admin, label: "Super Admins", icon: FaCrown, tone: "purple", role: "super_admin" }]
      : []),
    { value: stats.admin, label: "Admins", icon: FaCrown, tone: "rose", role: "admin" },
    { value: stats.instructor, label: "Instructors", icon: FaChalkboardTeacher, tone: "purple", role: "instructor" },
    { value: stats.student, label: "Students", icon: FaUserGraduate, tone: "emerald", role: "student" },
    { value: stats.verified, label: "Verified", icon: FaCheckCircle, tone: "sky" },
  ];

  return (
    <DashboardStatGrid columns={cards.length > 5 ? 6 : 5}>
      {cards.map(({ value, label, icon, tone, role }) => {
        const isClickable = Boolean(onSelectRole && role !== undefined);
        const isActive = isClickable && activeRole === role;

        const cardContent = (
          <DashboardStatCard
            label={label}
            value={value}
            icon={icon}
            tone={tone}
            className={cn(
              isClickable && "cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition",
              isActive && "ring-2 ring-indigo-500 ring-offset-2 ring-offset-card shadow-lg"
            )}
          />
        );

        if (!isClickable) {
          return <div key={label}>{cardContent}</div>;
        }

        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelectRole(role)}
            className={cn("text-start w-full rounded-xl cursor-pointer", focusRing)}
            aria-pressed={isActive}
            title={role === "" ? "Show all users" : `Filter by ${label}`}
          >
            {cardContent}
          </button>
        );
      })}
    </DashboardStatGrid>
  );
}
