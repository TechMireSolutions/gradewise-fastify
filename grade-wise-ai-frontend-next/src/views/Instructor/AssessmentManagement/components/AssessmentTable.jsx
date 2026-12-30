"use client";

import { cn } from "@/lib/cn.js";
import { card, tableHead, tableHeadCell, tableHeadCellEnd, tableRowHover } from "@/lib/ui.js";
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
                    <span className="truncate max-w-sm">{assessment.title}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <FaCalendarAlt className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span>{formatDate(assessment.created_at || assessment.createdAt)}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm whitespace-nowrap">
                  <StatusBadge variant={assessment.is_executed ? "success" : "warning"}>
                    {assessment.is_executed ? "Executed" : "Draft"}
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
