import Link from "next/link";
import { FaLock } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

export default function StudentAssessmentCard({ assessment }) {
  const isCompleted =
    assessment.status === "completed" || assessment.status === "graded";
  const maxAttempts = assessment.maxAttempts ?? 1;
  const attemptsUsed = assessment.attemptsUsed ?? (isCompleted ? 1 : 0);
  const hasPending =
    Boolean(assessment.hasPendingAttempt) || assessment.status === "pending";
  const isLocked =
    assessment.isLocked ?? (!hasPending && attemptsUsed >= maxAttempts);

  const actionLabel = hasPending
    ? maxAttempts > 1
      ? `Resume Attempt ${attemptsUsed + 1}/${maxAttempts}`
      : "Resume Assessment"
    : attemptsUsed > 0
      ? `Start Attempt ${attemptsUsed + 1}/${maxAttempts}`
      : "Start Assessment";

  const badgeVariant = isLocked
    ? "danger"
    : hasPending
      ? "warning"
      : isCompleted
        ? "success"
        : "info";

  const badgeLabel = isLocked
    ? "Locked"
    : hasPending
      ? "In Progress"
      : isCompleted
        ? "Completed"
        : "Available";

  return (
    <div
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 110px" }}
      className="@container bg-input rounded-xl border border-border p-4 sm:p-5 hover:border-indigo-500/30 transition duration-200"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-base text-secondary-foreground mb-1 break-words">
            {assessment.title || "Untitled Assessment"}
          </h3>
        </div>
        <span className="shrink-0 rounded-lg border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
          Attempts: {attemptsUsed}/{maxAttempts}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
        <StatusBadge variant={badgeVariant}>{badgeLabel}</StatusBadge>
        {isLocked ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background/60 px-4 py-2.5 text-xs font-semibold text-muted-foreground cursor-not-allowed min-h-[44px]"
            aria-label={`Assessment locked, ${attemptsUsed} of ${maxAttempts} attempts used`}
          >
            <FaLock className="text-[11px]" aria-hidden="true" />
            <span>Max Attempts Reached</span>
          </span>
        ) : (
          <Link
            href={`/student/assessments/${assessment.id}/take`}
            className={cn(
              btn.primary,
              "px-5 py-2.5 text-xs font-semibold rounded-xl min-h-[44px]"
            )}
            aria-label={`${actionLabel}: ${assessment.title || "Untitled"}`}
          >
            {actionLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
