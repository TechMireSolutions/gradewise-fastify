"use client";

import Link from "next/link";
import { FaArrowLeft, FaChartBar, FaBinoculars, FaCopy, FaEdit, FaPencilAlt, FaPrint, FaTrash, FaUsers } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import ActionMenu from "@/components/ui/ActionMenu.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import { getAssessmentStatus } from "@/utils/assessmentStatus.js";
import { detectUrdu } from "@/utils/translations.js";

/** Who it belongs to, and what this reader may do when that is not everything. */
function describeAssessment({ exam_title: examTitle, institute_name: institute }, { canEdit, canManage }) {
  const owners = [examTitle, institute].filter(Boolean).join(", ");
  const rights = !canEdit
    ? "You can see this assessment, but not change it."
    : !canManage && "You write the questions. The institute sets the times and the students.";
  if (!owners && !rights) return null;
  return (
    <>
      {owners && <bdi className="block">{owners}</bdi>}
      {rights && <span className="block">{rights}</span>}
    </>
  );
}

/** The assessment's name, its state and what can be done with it. The less common actions are in the menu. */
export default function AssessmentDetailHeader({ assessment, isCloning, onClone, takeMyself, onOpenPaper, onDelete }) {
  if (!assessment) return null;
  const { id, title, is_executed: isExecuted } = assessment;
  // An institute may let its admins only look at what teachers made.
  const canEdit = assessment.can_edit !== false;
  const canManage = canEdit && assessment.can_manage !== false;
  const isReady = assessment.is_ready !== false;
  const secondary = cn(btn.secondary, focusRing);

  return (
    <>
      <Link
        href="/instructor/assessments"
        className={cn(
          "-mt-4 mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground",
          focusRing
        )}
      >
        <FaArrowLeft className="size-3 rtl:rotate-180" aria-hidden="true" />
        Back to Assessments
      </Link>
      <PageHeader
        title={
          <bdi lang={detectUrdu(title)} className="break-words">
            {title}
          </bdi>
        }
        badge={<StatusBadge {...getAssessmentStatus(assessment)} />}
        description={describeAssessment(assessment, { canEdit, canManage })}
      >
        {canEdit && (
          <Link href={`/instructor/assessments/${id}/edit`} className={secondary}>
            <FaEdit aria-hidden="true" />
            Edit
          </Link>
        )}
        {canEdit && isReady && (
          <button type="button" onClick={() => onOpenPaper(assessment)} className={secondary}>
            <FaPrint aria-hidden="true" />
            Print PDF
          </button>
        )}
        {isExecuted && (
          <Link href={`/instructor/assessments/${id}/analytics`} className={secondary}>
            <FaChartBar aria-hidden="true" />
            Analytics
          </Link>
        )}
        {canManage && (
          <Link href={`/instructor/assessments/${id}/enroll`} className={cn(btn.primary, focusRing)}>
            <FaUsers aria-hidden="true" />
            Enroll
          </Link>
        )}
        {canEdit && (
          <ActionMenu
            label={`More actions for ${title}`}
            className={cn(btn.secondary, "min-w-11")}
            items={[
              isReady && { key: "preview", label: "Preview", icon: FaBinoculars, href: `/instructor/assessments/${id}/preview` },
              isReady && {
                key: "take",
                label: takeMyself.isOpening ? "Opening..." : "Take this exam myself",
                hint: "As a student would. Your result is marked as staff and left out of class averages.",
                icon: FaPencilAlt,
                disabled: takeMyself.isOpening,
                onSelect: takeMyself.takeExam,
              },
              { key: "clone", label: isCloning ? "Cloning..." : "Clone", icon: FaCopy, disabled: isCloning, onSelect: onClone },
              canManage && { key: "delete", label: "Delete", icon: FaTrash, tone: "danger", onSelect: () => onDelete(assessment) },
            ]}
          />
        )}
      </PageHeader>
    </>
  );
}
