import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

/** User counts by role. With `onSelectRole`, each role's card also filters the list. */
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
              isClickable && "cursor-pointer hover:border-border-strong",
              isActive && "border-primary bg-primary/8 hover:border-primary"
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
            className={cn("text-start w-full rounded-lg cursor-pointer", focusRing)}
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
