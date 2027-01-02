import { cn } from "@/lib/cn.js";
import { focusRingInset } from "@/lib/ui.js";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

/** User counts by role. With `onSelectRole`, each role's figure also filters the list. */
export default function UserStatsGrid({ stats, totalUsers, activeRole = "", onSelectRole }) {
  const cards = [
    { value: totalUsers, label: "Total Users", role: "" },
    { value: stats.admin, label: "Admins", role: "admin" },
    { value: stats.instructor, label: "Instructors", role: "instructor" },
    { value: stats.student, label: "Students", role: "student" },
    { value: stats.stopped, label: "Stopped" },
  ];

  return (
    <DashboardStatGrid columns={5}>
      {cards.map(({ value, label, role }) => {
        const isClickable = Boolean(onSelectRole && role !== undefined);
        const isActive = isClickable && activeRole === role;

        const cardContent = (
          <DashboardStatCard
            label={label}
            value={value}
            className={cn(
              isClickable && "hover:bg-btn-secondary",
              isActive && "border-b-2 border-primary bg-primary/8 hover:bg-primary/8"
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
            className={cn("text-start w-full cursor-pointer", focusRingInset)}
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
