import { FaChartLine } from "react-icons/fa";
import ProgressChart from "@/components/analytics/ProgressChart.jsx";
import ReportCardButton from "@/components/analytics/ReportCardButton.jsx";
import ResultFigures from "@/components/analytics/ResultFigures.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { ErrorState } from "@/components/ui/index.js";
import { toResultPoints } from "@/utils/analytics.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** The student's average and progress, with the report card. Nothing before the first result. */
export default function StudentProgress({ report, exams, query }) {
  if (query.isError && !report) {
    return (
      <ErrorState
        title="Could not load your average"
        message={getErrorMessage(query.error)}
        onRetry={query.refetch}
        retrying={query.isFetching}
        className="mx-auto mb-8 max-w-5xl"
      />
    );
  }
  if (!report?.completed) return null;
  return (
    <DashboardSectionCard
      title="Your progress"
      subtitle="Your latest attempt in each assessment counts"
      icon={FaChartLine}
      actions={<ReportCardButton report={{ ...report, exams }} size="sm" />}
      className="mx-auto max-w-5xl"
    >
      <ResultFigures figures={report} isOwn className="mb-6 sm:mb-6" />
      <ProgressChart points={toResultPoints(report.results)} label="Your results" detailColumn="Assessment" />
    </DashboardSectionCard>
  );
}
