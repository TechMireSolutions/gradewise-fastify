import ProgressChart from "@/components/analytics/ProgressChart.jsx";
import ResultFigures from "@/components/analytics/ResultFigures.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { ErrorState } from "@/components/ui/index.js";
import { toResultPoints } from "@/utils/analytics.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** The student's average and progress. Nothing before the first result. */
export default function StudentProgress({ report, query }) {
  if (query.isError && !report) {
    return (
      <ErrorState
        title="Could not load your average"
        message={getErrorMessage(query.error)}
        onRetry={query.refetch}
        retrying={query.isFetching}
        className="mb-8"
      />
    );
  }
  if (!report?.completed) return null;
  return (
    <DashboardSectionCard
      title="Your progress"
      subtitle="Your latest attempt in each assessment counts"
    >
      <ResultFigures figures={report} isOwn className="mb-6 sm:mb-6" />
      <ProgressChart points={toResultPoints(report.results)} label="Your results" detailColumn="Assessment" />
    </DashboardSectionCard>
  );
}
