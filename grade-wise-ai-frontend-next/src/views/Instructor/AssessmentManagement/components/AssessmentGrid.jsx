"use client";

import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getAssessmentStatus } from "@/utils/assessmentStatus.js";
import { describeWindow, formatDate } from "@/utils/formatDate.js";
import AssessmentActionButtons from "./AssessmentActionButtons.jsx";

/** Assessments as cards, or with `isFlush` as rows that fill the card they are in. */
export default function AssessmentGrid({
  assessments = [],
  cloningId,
  onClone,
  onOpenPaper,
  onRequestDelete,
  showOwner = false,
  showInstitute = true,
  isFlush = false,
}) {
  return (
    <div className={isFlush ? "divide-y divide-border" : "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"}>
      {assessments.map((assessment) => (
        <div
          key={assessment.id}
          style={{ contentVisibility: "auto", containIntrinsicSize: "auto 160px" }}
          className={cn(
            !isFlush && card,
            "flex flex-col justify-between gap-4 p-4 sm:p-5"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 text-base font-semibold text-foreground">
                <Link
                  href={`/instructor/assessments/${assessment.id}`}
                  className={cn("-my-2 flex min-h-11 items-center rounded-md py-2 underline-offset-2 hover:text-primary hover:underline", focusRing)}
                >
                  <bdi className="line-clamp-2 break-words">{assessment.title}</bdi>
                </Link>
              </h2>
              <StatusBadge {...getAssessmentStatus(assessment)} className="shrink-0" />
            </div>
            {showOwner && (
              <p className="mt-1 text-sm text-secondary-foreground">Instructor: {assessment.instructor_name}</p>
            )}
            {showInstitute && assessment.institute_name && (
              <p className="mt-1 text-sm text-secondary-foreground">
                Institute: <bdi>{assessment.institute_name}</bdi>
              </p>
            )}
            {assessment.exam_title && (
              <p className="mt-1 text-sm text-secondary-foreground">
                Exam: <bdi>{assessment.exam_title}</bdi>
              </p>
            )}
            {describeWindow(assessment) && (
              <p className="mt-1 text-sm text-secondary-foreground">{describeWindow(assessment)}</p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">Created {formatDate(assessment.created_at || assessment.createdAt)}</p>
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
