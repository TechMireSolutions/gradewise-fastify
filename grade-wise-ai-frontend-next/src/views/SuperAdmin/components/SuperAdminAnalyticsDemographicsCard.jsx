import { cn } from "@/lib/cn.js";
import { FaUsers, FaGraduationCap, FaChalkboardTeacher, FaCrown } from "react-icons/fa";
import { AnalyticsCard } from "./SuperAdminAnalyticsParts.jsx";

function RoleShare({ icon: Icon, iconClassName, barClassName, label, count, total }) {
  const share = total > 0 ? (count / total) * 100 : 0;
  return (
    <div>
      <div className="flex justify-between text-xs font-medium mb-1">
        <span className="flex items-center gap-1.5 text-foreground">
          <Icon className={iconClassName} aria-hidden="true" /> {label}
        </span>
        <span className="text-muted-foreground">
          {count} ({Math.round(share)}%)
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-input border border-border overflow-hidden">
        <div className={cn("h-full rounded-full", barClassName)} style={{ width: `${share}%` }} />
      </div>
    </div>
  );
}

export default function SuperAdminAnalyticsDemographicsCard({ users, superAdminCount }) {
  const { total } = users;

  return (
    <AnalyticsCard
      icon={FaUsers}
      iconClassName="text-indigo-500 dark:text-indigo-400"
      title="Role Demographics"
      badge={
        <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-input border border-border text-secondary-foreground whitespace-nowrap">
          {total} Total
        </span>
      }
      description="Distribution of roles across administrators, instructors, and enrolled students."
    >
      <div className="space-y-3">
        <RoleShare
          icon={FaGraduationCap}
          iconClassName="text-emerald-600 dark:text-emerald-400"
          barClassName="bg-emerald-500"
          label="Students"
          count={users.students}
          total={total}
        />
        <RoleShare
          icon={FaChalkboardTeacher}
          iconClassName="text-indigo-600 dark:text-indigo-400"
          barClassName="bg-indigo-500"
          label="Instructors"
          count={users.instructors}
          total={total}
        />
        <RoleShare
          icon={FaCrown}
          iconClassName="text-rose-600 dark:text-rose-400"
          barClassName="bg-rose-500"
          label="Administrators"
          count={users.admins}
          total={total}
        />
        {superAdminCount > 0 && (
          <RoleShare
            icon={FaCrown}
            iconClassName="text-purple-600 dark:text-purple-400"
            barClassName="bg-purple-500"
            label="Super Administrators"
            count={superAdminCount}
            total={total}
          />
        )}
      </div>
    </AnalyticsCard>
  );
}
