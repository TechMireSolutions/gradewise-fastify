import Link from "next/link";
import { btnSm } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getResultsPath, getSource, hasResults } from "@/utils/studentAssessments.js";

function getBadge({ hasPending, isDone, isLocked }) {
  if (hasPending) return { variant: "warning", label: "In progress" };
  if (isDone) return { variant: "success", label: "Completed" };
  // Every attempt ran out of time without being submitted.
  if (isLocked) return { variant: "neutral", label: "Closed" };
  return { variant: "info", label: "Available" };
}

export default function StudentAssessmentCard({ assessment }) {
  const title = assessment.title || "Untitled Assessment";
  const { label: source } = getSource(assessment);
  const isDone = hasResults(assessment);
  const maxAttempts = assessment.maxAttempts ?? 1;
  const attemptsUsed = assessment.attemptsUsed ?? (isDone ? 1 : 0);
  const hasPending = Boolean(assessment.hasPendingAttempt) || assessment.status === "pending";
  const isLocked = assessment.isLocked ?? (!hasPending && attemptsUsed >= maxAttempts);
  const badge = getBadge({ hasPending, isDone, isLocked });

  const nextAttempt = `Attempt ${attemptsUsed + 1}/${maxAttempts}`;
  const actionLabel = hasPending
    ? maxAttempts > 1 ? `Resume ${nextAttempt}` : "Resume Assessment"
    : attemptsUsed > 0 ? `Start ${nextAttempt}` : "Start Assessment";

  return (
    <div
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 110px" }}
      className="@container bg-input rounded-lg border border-border p-4 sm:p-5 hover:border-primary/30 transition duration-200"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-base text-secondary-foreground break-words">{title}</h3>
          {source && <bdi className="mt-0.5 block truncate text-sm text-muted-foreground">{source}</bdi>}
        </div>
        <span className="shrink-0 rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
          Attempts: {attemptsUsed}/{maxAttempts}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
          {isLocked && <span className="text-xs text-muted-foreground">No attempts left</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDone && (
            <Link
              href={getResultsPath(assessment.attemptId)}
              className={isLocked ? btnSm.primary : btnSm.secondary}
              aria-label={`View results: ${title}`}
            >
              View results
            </Link>
          )}
          {!isLocked && (
            <Link
              href={`/student/assessments/${assessment.id}/take`}
              className={btnSm.primary}
              aria-label={`${actionLabel}: ${title}`}
            >
              {actionLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
