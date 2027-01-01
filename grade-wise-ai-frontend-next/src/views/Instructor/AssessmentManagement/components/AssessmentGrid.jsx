"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getAssessmentStatus } from "@/utils/assessmentStatus.js";
import { describeWindow, formatDate } from "@/utils/formatDate.js";
import { FaClipboardList, FaCalendarAlt } from "react-icons/fa";
import AssessmentActionButtons from "./AssessmentActionButtons.jsx";

export default function AssessmentGrid({
  assessments = [],
  cloningId,
  onClone,
  onOpenPaper,
  onRequestDelete,
  showOwner = false,
  showInstitute = true,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {assessments.map((assessment) => (
        <div
          key={assessment.id}
          style={{ contentVisibility: "auto", containIntrinsicSize: "auto 220px" }}
          className={cn(
            card,
            "p-6 flex flex-col justify-between space-y-4 hover:border-primary/30 transition duration-200"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <div className="p-2 rounded-lg bg-primary/10 border border-primary/25 shrink-0">
                  <FaClipboardList className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-foreground text-base truncate">
                  {assessment.title}
                </h2>
              </div>
              <StatusBadge {...getAssessmentStatus(assessment)} className="shrink-0" />
            </div>
            {showOwner && (
              <p className="mt-2 ps-1 text-xs text-secondary-foreground">Instructor: {assessment.instructor_name}</p>
            )}
            {showInstitute && assessment.institute_name && (
              <p className="mt-2 ps-1 text-xs text-secondary-foreground">
                Institute: <bdi>{assessment.institute_name}</bdi>
              </p>
            )}
            {assessment.exam_title && (
              <p className="mt-2 ps-1 text-xs text-secondary-foreground">
                Exam: <bdi>{assessment.exam_title}</bdi>
              </p>
            )}
            {describeWindow(assessment) && (
              <p className="mt-2 ps-1 text-xs text-secondary-foreground">{describeWindow(assessment)}</p>
            )}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2 ps-1">
              <FaCalendarAlt className="w-3 h-3 opacity-70" aria-hidden="true" />
              <span>Created: {formatDate(assessment.created_at || assessment.createdAt)}</span>
            </div>
          </div>

          <AssessmentActionButtons
            assessment={assessment}
            mode="grid"
            cloningId={cloningId}
            onClone={onClone}
            onOpenPaper={onOpenPaper}
            onRequestDelete={onRequestDelete}
          />
        </div>
      ))}
    </div>
  );
}
