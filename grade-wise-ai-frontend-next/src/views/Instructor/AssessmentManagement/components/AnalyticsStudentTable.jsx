"use client";

import { cn } from "@/lib/cn.js";
import { card, cardHeader, focusRing, tableHead, tableHeadCell } from "@/lib/ui.js";
import EmptyState from "@/components/ui/EmptyState";
import { FaUsers } from "react-icons/fa";
import { StudentResultCard, StudentTableRow, toRow } from "./AnalyticsStudentRow.jsx";

const HEADERS = ["Student", "Questions", "Correct", "Score", "Time Used", "Actions"];

export default function AnalyticsStudentTable({
  students = [],
  assessmentTitle = "",
  onViewStudentAnswers,
  onDownloadReport,
  loadingStudentId = null,
}) {
  const rows = students.map(toRow);
  const title = assessmentTitle || "Enrolled Students Results";
  const actionsOf = (row) => ({
    onView: onViewStudentAnswers,
    onDownload: onDownloadReport,
    loading: row.id === loadingStudentId,
  });

  if (rows.length === 0) {
    return (
      <div className={cn(card, "mb-10 overflow-hidden")}>
        <EmptyState
          icon={FaUsers}
          title="No students enrolled"
          description="Enroll students in this assessment to see their results here."
        />
      </div>
    );
  }

  return (
    <div className="mb-10">
      <div className={cn(card, "hidden overflow-hidden lg:block")}>
        <div className={cardHeader}>
          <h2 className="text-lg font-semibold text-foreground text-balance">{title}</h2>
        </div>
        <div className={cn("overflow-x-auto", focusRing)} tabIndex={0} role="region" aria-label="Student results table">
          <table className="min-w-full">
            <thead>
              <tr className={tableHead}>
                {HEADERS.map((header) => (
                  <th key={header} scope="col" className={tableHeadCell}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <StudentTableRow key={row.key} row={row} {...actionsOf(row)} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-4 lg:hidden">
        <h2 className="text-lg font-semibold text-foreground text-balance">{title}</h2>
        {rows.map((row) => (
          <StudentResultCard key={row.key} row={row} {...actionsOf(row)} />
        ))}
      </div>
    </div>
  );
}
