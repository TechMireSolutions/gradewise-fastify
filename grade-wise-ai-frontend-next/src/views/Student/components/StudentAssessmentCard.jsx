import Link from "next/link";
import { btnSm } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getWindowState } from "@/utils/examWindow.js";
import { formatDateTime } from "@/utils/formatDate.js";
import { canSeeResults, getResultsPath, getSource, hasResults } from "@/utils/studentAssessments.js";

function getBadge({ hasPending, isDone, isLocked, isReady, windowState }) {
  if (hasPending) return { variant: "warning", label: "In progress" };
  if (isDone) return { variant: "success", label: "Completed" };
  if (windowState === "upcoming" || (!isReady && windowState === "open")) return { variant: "neutral", label: "Not open yet" };
  // It closed before they took it, or every attempt ran out of time without being submitted.
  if (isLocked || windowState === "closed") return { variant: "neutral", label: "Closed" };
  return { variant: "info", label: "Available" };
}

function ExamTimes({ assessment: { opensAt, closesAt }, windowState }) {
  const text = {
    upcoming: `Opens ${formatDateTime(opensAt)}`,
    open: closesAt && `Closes ${formatDateTime(closesAt)}`,
    closed: `Closed ${formatDateTime(closesAt)}`,
  }[windowState];
  return text ? <span className="text-xs text-muted-foreground tabular-nums">{text}</span> : null;
}

export default function StudentAssessmentCard({ assessment, now }) {
  const title = assessment.title || "Untitled Assessment";
  const { label: source } = getSource(assessment);
  const isDone = hasResults(assessment);
  const maxAttempts = assessment.maxAttempts ?? 1;
  const attemptsUsed = assessment.attemptsUsed ?? (isDone ? 1 : 0);
  const hasPending = Boolean(assessment.hasPendingAttempt) || assessment.status === "pending";
  const isLocked = assessment.isLocked ?? (!hasPending && attemptsUsed >= maxAttempts);
  const windowState = getWindowState(assessment, now);
  // Its teacher may still be writing it.
  const isReady = assessment.isReady !== false;
  const badge = getBadge({ hasPending, isDone, isLocked, isReady, windowState });
  const canOpen = hasPending || (isReady && !isLocked && windowState === "open");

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
          {(assessment.examTitle || source) && (
            <bdi className="mt-0.5 block truncate text-sm text-muted-foreground">
              {[assessment.examTitle, source].filter(Boolean).join(", ")}
            </bdi>
          )}
        </div>
        <span className="shrink-0 rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
          Attempts: {attemptsUsed}/{maxAttempts}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
          {isDone && assessment.isResultHidden && <span className="text-xs text-muted-foreground">Results not released yet</span>}
          {isLocked && <span className="text-xs text-muted-foreground">No attempts left</span>}
          {!isLocked && !hasPending && <ExamTimes assessment={assessment} windowState={windowState} />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSeeResults(assessment) && (
            <Link
              href={getResultsPath(assessment.attemptId)}
              className={canOpen ? btnSm.secondary : btnSm.primary}
              aria-label={`View results: ${title}`}
            >
              View results
            </Link>
          )}
          {canOpen && (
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
