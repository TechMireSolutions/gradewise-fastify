import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btn, card, focusRing } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { formatDuration } from "@/utils/formatDate.js";
import { getExamAction } from "@/utils/studentExams.js";
import { describeExamTime, getExamBadge, getExamTitle, listExamOwners } from "../utils/examText.js";

/** The exam to do first, with the one button that opens it. */
export default function NextExam({ entry }) {
  const { exam, status, canOpen, maxAttempts, attemptsUsed } = entry;
  const title = getExamTitle(exam);
  const action = getExamAction(entry);
  const time = describeExamTime(entry);
  const facts = [
    exam.questionCount > 0 && (exam.questionCount === 1 ? "1 question" : `${exam.questionCount} questions`),
    exam.durationSeconds > 0 && formatDuration(exam.durationSeconds),
    maxAttempts > 1 && `Attempt ${attemptsUsed + 1} of ${maxAttempts}`,
  ].filter(Boolean);

  return (
    <section
      aria-labelledby="next-exam"
      className={cn(card, "@container mb-8 border-border-strong p-5 sm:p-7")}
    >
      <div className="flex flex-col gap-5 @xl:flex-row @xl:items-end @xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge {...getExamBadge(status)} />
            {time && <p className="text-sm text-secondary-foreground tabular-nums">{time}</p>}
          </div>
          <h2 id="next-exam" className="mt-3 text-xl font-semibold text-foreground text-balance break-words sm:text-2xl">
            <bdi>{title}</bdi>
          </h2>
          <bdi className="mt-1 block text-sm text-muted-foreground">{listExamOwners(exam)}</bdi>
          {facts.length > 0 && (
            <ul aria-label="About this exam" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-secondary-foreground tabular-nums">
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          )}
        </div>
        {canOpen && (
          <Link
            href={`/student/assessments/${exam.id}/take`}
            aria-label={`${action}: ${title}`}
            className={cn(btn.primary, "w-full shrink-0 @xl:w-auto", focusRing)}
          >
            {action}
          </Link>
        )}
      </div>
    </section>
  );
}
