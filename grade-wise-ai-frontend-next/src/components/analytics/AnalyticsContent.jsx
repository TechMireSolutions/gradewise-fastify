import { FaChartLine } from "react-icons/fa";
import { CardListSkeleton, DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { EmptyState, ErrorState } from "@/components/ui/index.js";
import { toMonthPoints } from "@/utils/analytics.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import ProgressChart from "./ProgressChart.jsx";
import ResultFigures from "./ResultFigures.jsx";

export const MONTHLY_CHART = { label: "Average by month", firstColumn: "Month", detailColumn: "Results" };

/**
 * What every analytics page of a group starts with: loading, errors, no results, the figures and
 * the monthly line. `children(data)` are its tables. `showsEmpty(data)` keeps them without results.
 */
export default function AnalyticsContent({ query, emptyText, showsEmpty, children }) {
  const { data, isError, error, isFetching, refetch } = query;
  if (isError && !data) {
    return <ErrorState title="Could not load the analytics" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />;
  }
  if (!data) return <CardListSkeleton count={3} />;
  if (!data.completed) {
    return (
      <>
        <EmptyState icon={FaChartLine} title="No results yet" description={emptyText} className="mb-8" />
        {showsEmpty?.(data) && children(data)}
      </>
    );
  }
  return (
    <div aria-busy={isFetching}>
      <ResultFigures figures={data} className="mb-6 sm:mb-6" />
      <DashboardSectionCard title="Progress" subtitle="Average of each month">
        <ProgressChart points={toMonthPoints(data.progress)} {...MONTHLY_CHART} />
      </DashboardSectionCard>
      {children(data)}
    </div>
  );
}
