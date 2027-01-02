"use client";

import { cn } from "@/lib/cn.js";
import { redPen } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { ErrorState, StatusBadge } from "@/components/ui/index.js";
import { formatAverage } from "@/utils/analytics.js";
import { describeOwnSubject } from "@/utils/exams.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getSource } from "@/utils/studentAssessments.js";

function getBadge({ isReleased, isFinal, isPassed }) {
  if (!isReleased) return { variant: "neutral", label: "Results not released yet" };
  if (!isFinal) return { variant: "warning", label: "So far" };
  if (isPassed == null) return { variant: "neutral", label: "Final result" };
  return isPassed ? { variant: "success", label: "Passed" } : { variant: "danger", label: "Failed" };
}

function Figures({ exam }) {
  const figures = [
    ["Total", exam.percentage == null ? null : `${exam.percentage}% (${exam.score} / ${exam.totalMarks})`],
    ["Your rank", exam.rank && `${exam.rank} of ${exam.rankedCount}`],
    ["Class average", exam.classAverage == null ? null : formatAverage(exam.classAverage)],
  ];
  return (
    <dl className="mt-4 grid gap-4 sm:grid-cols-3">
      {figures.map(([label, value], index) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className={cn("mt-0.5 text-lg", index === 0 && value ? redPen : "font-medium text-foreground tabular-nums")}>{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function ExamResult({ exam }) {
  const badge = getBadge(exam);
  return (
    <li className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground break-words">
            <bdi>{exam.title}</bdi>
          </h3>
          <bdi className="text-sm text-muted-foreground">{getSource(exam).label}</bdi>
        </div>
        <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
      </div>
      {exam.isReleased && <Figures exam={exam} />}
      <ul aria-label={`Subjects of ${exam.title}`} className="mt-4 divide-y divide-border border-t border-border">
        {exam.subjects.map((subject) => (
          <li key={subject.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5 text-sm">
            <bdi className="text-foreground">{subject.title}</bdi>
            <span className="text-secondary-foreground tabular-nums">
              {describeOwnSubject(exam, subject)}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** One result for each exam with several subjects. Nothing for students who have none. */
export default function StudentExamResults({ exams, query }) {
  if (query.isError && !query.data) {
    return (
      <ErrorState
        title="Could not load your exam results"
        message={getErrorMessage(query.error)}
        onRetry={query.refetch}
        retrying={query.isFetching}
        className="mb-8"
      />
    );
  }
  if (exams.length === 0) return null;
  return (
    <DashboardSectionCard
      title="Exams"
      subtitle="Your total in exams with several subjects"
      bodyClassName=""
    >
      <ul className="divide-y divide-border">
        {exams.map((exam) => (
          <ExamResult key={exam.id} exam={exam} />
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
