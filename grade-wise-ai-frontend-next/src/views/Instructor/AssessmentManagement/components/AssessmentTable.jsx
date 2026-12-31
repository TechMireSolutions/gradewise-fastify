"use client";

import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing, tableHead, tableHeadCell, tableHeadCellEnd, tableRowHover } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { formatDate } from "@/utils/formatDate.js";
import { FaClipboardList, FaCalendarAlt } from "react-icons/fa";
import AssessmentActionButtons from "./AssessmentActionButtons.jsx";

export default function AssessmentTable({
  assessments = [],
  cloningId,
  onClone,
  onOpenPaper,
  onRequestDelete,
  showOwner = false,
  label = "Assessments table",
  className = cn(card, "overflow-hidden shadow-xl"),
}) {
  return (
    <div className={className}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
        <table className="w-full text-start border-collapse min-w-[700px]">
          <thead>
            <tr className={tableHead}>
              <th className={tableHeadCell}>
                Assessment Title
              </th>
              {showOwner && <th className={tableHeadCell}>Instructor</th>}
              <th className={tableHeadCell}>
                Created On
              </th>
              <th className={tableHeadCell}>
                Status
              </th>
              <th className={cn(tableHeadCellEnd, "pe-8")}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card/40">
            {assessments.map((assessment) => (
              <tr key={assessment.id} className={tableRowHover}>
                <td className="px-6 py-4 text-sm font-semibold text-foreground">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/20 shrink-0">
                      <FaClipboardList className="w-4 h-4 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                    </div>
                    <Link
                      href={`/instructor/assessments/${assessment.id}`}
                      className={cn(
                        "inline-flex min-h-11 min-w-0 items-center rounded-lg hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline underline-offset-2",
                        focusRing
                      )}
                    >
                      <span className="truncate max-w-sm">{assessment.title}</span>
                    </Link>
                  </div>
                </td>
                {showOwner && (
                  <td className="px-6 py-4 text-sm text-secondary-foreground">{assessment.instructor_name}</td>
                )}
                <td className="px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <FaCalendarAlt className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span>{formatDate(assessment.created_at || assessment.createdAt)}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm whitespace-nowrap">
                  <StatusBadge variant={assessment.is_executed ? "success" : "warning"}>
                    {assessment.is_executed ? "In use" : "Draft"}
                  </StatusBadge>
                </td>
                <td className="px-6 py-4">
                  <AssessmentActionButtons
                    assessment={assessment}
                    mode="chips"
                    className="justify-end"
                    cloningId={cloningId}
                    onClone={onClone}
                    onOpenPaper={onOpenPaper}
                    onRequestDelete={onRequestDelete}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
