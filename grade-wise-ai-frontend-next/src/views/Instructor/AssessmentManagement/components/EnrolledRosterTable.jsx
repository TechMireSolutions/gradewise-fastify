"use client";

import { cn } from "@/lib/cn.js";
import { accentPanel, card, cardHeader, chip, chipTone, focusRing, iconBadge, tableHead, tableHeadCell, tableHeadCellEnd, tableRowHover } from "@/lib/ui.js";
import { ErrorState, LoadingSpinner, SearchField } from "@/components/ui";
import StaffBadge from "@/components/ui/StaffBadge.jsx";
import { hasRole } from "@/config/roles.js";
import { FaUsers, FaUserGraduate, FaUserMinus } from "react-icons/fa";
import { getSignInName } from "@/utils/signInName.js";

function UnenrollButton({ student, onClick }) {
  return (
    <button
      type="button"
      onClick={() => onClick(student)}
      className={cn(chip, chipTone.danger, "shrink-0", focusRing)}
      aria-label={`Unenroll ${student?.name}`}
    >
      <FaUserMinus className="text-xs" aria-hidden="true" />
      <span>Unenroll</span>
    </button>
  );
}

export default function EnrolledRosterTable({
  students = [],
  totalCount = 0,
  loading = false,
  error = null,
  onRetry,
  searchTerm = "",
  onSearchChange,
  onRequestUnenroll,
}) {
  return (
    <div className={cn(card, "h-fit overflow-hidden")}>
      <div className={cardHeader}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={iconBadge}>
              <FaUsers className="text-sm" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground text-balance">Enrolled Roster</h2>
              {!error && <p className="text-xs text-muted-foreground">{totalCount} {totalCount === 1 ? "student" : "students"} enrolled</p>}
            </div>
          </div>

          {!error && totalCount > 3 && (
            <SearchField
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search enrolled..."
              className="w-full sm:w-56"
            />
          )}
        </div>
      </div>

      <div className="p-6">
        {error ? (
          <ErrorState title="Could not load enrolled students" message={error} onRetry={onRetry} retrying={loading} />
        ) : loading && students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="p-4 rounded-full bg-primary/10 border border-primary/25">
              <LoadingSpinner size="lg" />
            </div>
            <p className="text-muted-foreground text-sm">Loading enrolled students...</p>
          </div>
        ) : totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className={cn(accentPanel, "w-16 h-16 rounded-xl flex items-center justify-center mb-4")}>
              <FaUserGraduate className="text-primary text-2xl" aria-hidden="true" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-1 text-balance">No Students Enrolled</h3>
            <p className="text-muted-foreground text-sm max-w-xs text-pretty">
              Choose registered students, or register a new one, to enroll them in this assessment.
            </p>
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            No students match &quot;{searchTerm}&quot;.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label="Enrolled students roster">
              <table className="min-w-full">
                <thead className={tableHead}>
                  <tr>
                    <th className={tableHeadCell}>
                      Student Name
                    </th>
                    <th className={tableHeadCell}>
                      Email or sign-in name
                    </th>
                    <th className={tableHeadCellEnd}>
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card/40">
                  {students.map((s) => (
                    <tr key={s?.id} className={tableRowHover}>
                      <td className="px-6 py-3.5 text-sm font-medium text-foreground">
                        {s?.name} {hasRole(s?.role, "instructor") && <StaffBadge className="ms-1" />}
                      </td>
                      <td className="px-6 py-3.5 text-sm text-muted-foreground">
                        {getSignInName(s)}
                      </td>
                      <td className="px-6 py-3.5 text-end">
                        <UnenrollButton student={s} onClick={onRequestUnenroll} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden space-y-3">
              {students.map((s) => (
                <div
                  key={s?.id}
                  style={{ contentVisibility: "auto", containIntrinsicSize: "auto 100px" }}
                  className="bg-input/60 rounded-lg border border-border p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground text-sm truncate">{s?.name}</p>
                    {hasRole(s?.role, "instructor") && <StaffBadge />}
                    <p className="text-xs text-muted-foreground truncate">{getSignInName(s)}</p>
                  </div>
                  <UnenrollButton student={s} onClick={onRequestUnenroll} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
