"use client";

import { detectUrdu } from "@/utils/translations.js";
import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { getAssessmentStatus } from "@/utils/assessmentStatus.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaEdit,
  FaCopy,
  FaUsers,
  FaPrint,
  FaPencilAlt,
  FaBinoculars,
  FaChartBar,
  FaTrash,
  FaUniversity,
  FaLayerGroup,
} from "react-icons/fa";

export default function AssessmentDetailHeader({
  assessment,
  isCloning,
  onClone,
  takeMyself,
  onOpenPaper,
  onDelete,
}) {
  if (!assessment) return null;
  // An institute may let its admins only look at what teachers made.
  const canEdit = assessment.can_edit !== false;
  const canManage = canEdit && assessment.can_manage !== false;
  const isReady = assessment.is_ready !== false;
  const status = getAssessmentStatus(assessment);
  const StatusIcon = assessment.is_executed ? FaCheckCircle : FaEdit;

  return (
    <>
      {/* Breadcrumb Back Link & Title */}
      <div className="px-6 pt-4 pb-6">
        <div className="flex items-center gap-2 mb-2">
          <Link
            href="/instructor/assessments"
            className={cn(
              "min-h-11 py-2 -ms-1 px-1 rounded-md text-primary hover:text-primary-hover font-medium text-sm transition-colors duration-150 cursor-pointer inline-flex items-center gap-1.5",
              focusRing
            )}
          >
            <FaArrowLeft className="text-xs" /> Back to Assessments
          </Link>
        </div>
        <PageHeader title="Assessment Details" description="View and manage this assessment." className="mb-0" />
      </div>

      {/* Card Header Top Bar */}
      <div className="px-6 py-5 border-b border-border bg-input">
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-4">
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-semibold text-foreground mb-3 break-words text-balance">
              <bdi lang={detectUrdu(assessment.title)}>{assessment.title}</bdi>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant={status.variant}>
                <StatusIcon className="text-xs" aria-hidden="true" />
                <span>{status.label}</span>
              </StatusBadge>
              {assessment.exam_title && (
                <StatusBadge>
                  <FaLayerGroup className="text-xs" aria-hidden="true" />
                  <bdi>{assessment.exam_title}</bdi>
                </StatusBadge>
              )}
              {assessment.institute_name && (
                <StatusBadge>
                  <FaUniversity className="text-xs" aria-hidden="true" />
                  <bdi>{assessment.institute_name}</bdi>
                </StatusBadge>
              )}
              {canEdit && !canManage && (
                <p className="text-sm text-muted-foreground">You write the questions. The institute sets the times and the students.</p>
              )}
              {!canEdit && <p className="text-sm text-muted-foreground">You can see this assessment, but not change it.</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEdit && isReady && (
              <>
                <Link
                  href={`/instructor/assessments/${assessment.id}/preview`}
                  className={cn(btn.secondary, focusRing)}
                >
                  <FaBinoculars aria-hidden="true" />
                  <span>Preview</span>
                </Link>
                <button
                  type="button"
                  onClick={takeMyself.takeExam}
                  disabled={takeMyself.isOpening}
                  title="Take it as a student would. Your result is marked as staff and left out of class averages."
                  className={cn(btn.secondary, focusRing)}
                >
                  <FaPencilAlt aria-hidden="true" />
                  <span>{takeMyself.isOpening ? "Opening..." : "Take this exam myself"}</span>
                </button>
              </>
            )}
            {assessment.is_executed && (
              <Link
                href={`/instructor/assessments/${assessment.id}/analytics`}
                className={cn(btn.secondary, focusRing)}
              >
                <FaChartBar aria-hidden="true" />
                <span>Analytics</span>
              </Link>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={onClone}
                  disabled={isCloning}
                  className={cn(btn.secondary, focusRing)}
                  aria-label="Clone Assessment"
                >
                  <FaCopy aria-hidden="true" />
                  <span>{isCloning ? "Cloning..." : "Clone"}</span>
                </button>
                <Link
                  href={`/instructor/assessments/${assessment.id}/edit`}
                  className={cn(btn.secondary, focusRing)}
                >
                  <FaEdit aria-hidden="true" />
                  <span>Edit</span>
                </Link>
                {canManage && (
                  <>
                    <Link
                      href={`/instructor/assessments/${assessment.id}/enroll`}
                      className={cn(btn.secondary, focusRing)}
                    >
                      <FaUsers aria-hidden="true" />
                      <span>Enroll</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(assessment)}
                      className={cn(btn.danger, focusRing)}
                    >
                      <FaTrash aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
                {isReady && (
                  <button
                    type="button"
                    onClick={() => onOpenPaper(assessment)}
                    className={cn(btn.primary, focusRing)}
                  >
                    <FaPrint aria-hidden="true" />
                    <span>Print PDF</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
