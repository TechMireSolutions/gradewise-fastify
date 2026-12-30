import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import {
  FaUsers,
  FaGraduationCap,
  FaChalkboardTeacher,
  FaCrown,
} from "react-icons/fa";

export default function SuperAdminAnalyticsDemographicsCard({
  users,
  superAdminCount,
}) {
  return (
    <div className={cn(card, "@container shadow-2xl p-5 sm:p-8")}>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <FaUsers className="text-indigo-500 dark:text-indigo-400" />
          Role Demographics
        </h2>
        <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-input border border-border text-secondary-foreground whitespace-nowrap">
          {users.total} Total
        </span>
      </div>

      <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
        Distribution of roles across administrators, instructors, and enrolled students.
      </p>

      <div className="space-y-3">
        {/* Students */}
        <div>
          <div className="flex justify-between text-xs font-medium mb-1">
            <span className="flex items-center gap-1.5 text-foreground">
              <FaGraduationCap className="text-emerald-600 dark:text-emerald-400" /> Students
            </span>
            <span className="text-muted-foreground">{users.students} ({users.total > 0 ? Math.round((users.students / users.total) * 100) : 0}%)</span>
          </div>
          <div className="w-full h-2 rounded-full bg-input border border-border overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${users.total > 0 ? (users.students / users.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Instructors */}
        <div>
          <div className="flex justify-between text-xs font-medium mb-1">
            <span className="flex items-center gap-1.5 text-foreground">
              <FaChalkboardTeacher className="text-indigo-600 dark:text-indigo-400" /> Instructors
            </span>
            <span className="text-muted-foreground">{users.instructors} ({users.total > 0 ? Math.round((users.instructors / users.total) * 100) : 0}%)</span>
          </div>
          <div className="w-full h-2 rounded-full bg-input border border-border overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full"
              style={{ width: `${users.total > 0 ? (users.instructors / users.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Admins */}
        <div>
          <div className="flex justify-between text-xs font-medium mb-1">
            <span className="flex items-center gap-1.5 text-foreground">
              <FaCrown className="text-rose-600 dark:text-rose-400" /> Administrators
            </span>
            <span className="text-muted-foreground">{users.admins} ({users.total > 0 ? Math.round((users.admins / users.total) * 100) : 0}%)</span>
          </div>
          <div className="w-full h-2 rounded-full bg-input border border-border overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full"
              style={{ width: `${users.total > 0 ? (users.admins / users.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Super Admins (if any) */}
        {superAdminCount > 0 && (
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span className="flex items-center gap-1.5 text-foreground">
                <FaCrown className="text-purple-600 dark:text-purple-400" /> Super Administrators
              </span>
              <span className="text-muted-foreground">
                {superAdminCount} (
                {users.total > 0
                  ? Math.round((superAdminCount / users.total) * 100)
                  : 0}
                %)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-input border border-border overflow-hidden">
              <div
                className="h-full bg-purple-500 rounded-full"
                style={{
                  width: `${users.total > 0 ? (superAdminCount / users.total) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
