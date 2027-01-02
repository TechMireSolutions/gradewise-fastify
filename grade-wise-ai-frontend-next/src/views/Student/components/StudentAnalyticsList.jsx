import { FaGraduationCap } from "react-icons/fa";
import { btnSm } from "@/lib/ui.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import { formatDate } from "@/utils/formatDate.js";
import { formatPercent } from "@/utils/analytics.js";
import { getSource } from "@/utils/studentAssessments.js";
import {
  DashboardSectionCard,
  CardListSkeleton,
} from "@/components/dashboard/shared/index.js";
import MarkedRow from "./MarkedRow.jsx";

/** Every exam with a result. `results` are those of the student's report, which hold the marks. */
export default function StudentAnalyticsList({
  assessments = [],
  results = [],
  selectedAttemptId,
  onSelect,
  loading = false,
}) {
  const marks = new Map(results.map((result) => [result.attemptId, result]));

  return (
    <DashboardSectionCard
      title="Completed Assessments"
      subtitle="Select an assessment to see your score and answers"
      bodyClassName=""
    >
      {loading ? (
        <CardListSkeleton count={3} className="p-4 sm:p-6" />
      ) : assessments.length > 0 ? (
        <ul className="divide-y divide-border">
          {assessments.map((a) => {
            const isSelected = selectedAttemptId === a.attemptId;
            const result = marks.get(a.attemptId);
            const isGrading = Boolean(result?.isGrading);

            return (
              <MarkedRow
                key={a.id}
                mark={result?.percentage == null || isGrading ? null : formatPercent(result.percentage)}
                title={a.title || "Assessment"}
                source={getSource(a).label}
                note={`Completed ${formatDate(a.completedAt)}${isGrading ? ". Still being graded" : ""}`}
                isCurrent={isSelected}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(a.attemptId)}
                  className={btnSm.secondary}
                  aria-label={`View results for ${a.title || "assessment"}`}
                >
                  {isSelected ? "Viewing results" : "View results"}
                </button>
              </MarkedRow>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={FaGraduationCap}
          title="No Completed Assessments"
          description="You have not completed any assessments yet. Start one from your dashboard."
          className="border-0"
        />
      )}
    </DashboardSectionCard>
  );
}
