"use client";

import { useQuery } from "@tanstack/react-query";
import { FaLayerGroup } from "react-icons/fa";
import { panel } from "@/lib/ui.js";
import useAuthStore from "@/features/auth/store.js";
import { fetchExamResultsAPI } from "@/features/student-analytics/api.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { ErrorState, StatusBadge } from "@/components/ui/index.js";
import { SUBJECT_STATES, describeSubjectResult } from "@/utils/exams.js";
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
    ["Class average", exam.classAverage == null ? null : `${exam.classAverage}%`],
  ];
  return (
    <dl className="mt-4 grid gap-4 sm:grid-cols-3">
      {figures.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-lg font-medium text-foreground tabular-nums">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function ExamResult({ exam }) {
  const badge = getBadge(exam);
  return (
    <li className={`${panel} p-4 sm:p-5`}>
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
              {exam.isReleased ? describeSubjectResult(subject) : SUBJECT_STATES[subject.state]}
              {subject.state === "grading" && ", still being graded"}
              {subject.isPassed != null && (subject.isPassed ? ", passed" : `, failed (pass mark ${subject.passPercent}%)`)}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** One result for each exam with several subjects. Nothing for students who have none. */
export default function StudentExamResults() {
  const userId = useAuthStore((state) => state.user?.id);
  const { data: exams, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["student-exams", userId],
    queryFn: async () => (await fetchExamResultsAPI()).data.data ?? [],
    staleTime: 0,
  });
  if (isError && !exams) {
    return (
      <ErrorState
        title="Could not load your exam results"
        message={getErrorMessage(error)}
        onRetry={refetch}
        retrying={isFetching}
        className="mx-auto mb-8 max-w-5xl"
      />
    );
  }
  if (!Array.isArray(exams) || exams.length === 0) return null;
  return (
    <DashboardSectionCard
      title="Exams"
      subtitle="Your total in exams with several subjects"
      icon={FaLayerGroup}
      className="mx-auto max-w-5xl"
    >
      <ul className="space-y-4">
        {exams.map((exam) => (
          <ExamResult key={exam.id} exam={exam} />
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
