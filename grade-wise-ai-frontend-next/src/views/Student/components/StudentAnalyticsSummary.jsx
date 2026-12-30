import { btnSm } from "@/lib/ui.js";
import { getAttemptSummary } from "@/utils/attemptSummary.js";
import { FaChartBar, FaClock, FaCheckCircle, FaFilePdf } from "react-icons/fa";
import {
  DashboardSectionCard,
  DashboardStatCard,
  DashboardStatGrid,
} from "@/components/dashboard/shared/index.js";

export default function StudentAnalyticsSummary({
  liveDetails,
  onDownloadReport,
  downloadLoading = false,
}) {
  const { title, scorePercentage, correctCount, questionCount, pendingCount, timeTaken } = getAttemptSummary(liveDetails);

  return (
    <div className="mt-10 max-w-5xl mx-auto space-y-6">
      <DashboardSectionCard
        title={title}
        subtitle="Detailed Performance Summary"
        icon={FaChartBar}
        actions={
          <button
            type="button"
            onClick={onDownloadReport}
            disabled={downloadLoading}
            className={btnSm.primary}
          >
            <FaFilePdf aria-hidden="true" />
            <span>{downloadLoading ? "Generating PDF..." : "Download Report"}</span>
          </button>
        }
      >
        <DashboardStatGrid columns={3} className="mb-0">
          <DashboardStatCard
            label="Score"
            value={`${scorePercentage}%`}
            icon={FaChartBar}
            tone="emerald"
          />
          <DashboardStatCard
            label="Time Taken"
            value={timeTaken}
            icon={FaClock}
            tone="indigo"
          />
          <DashboardStatCard
            label="Correct Answers"
            value={questionCount > 0 ? `${correctCount} / ${questionCount}` : "—"}
            icon={FaCheckCircle}
            tone="amber"
          />
        </DashboardStatGrid>
        {pendingCount > 0 && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            {pendingCount === 1 ? "1 answer is" : `${pendingCount} answers are`} still being graded, so this score may
            change. This page updates by itself.
          </p>
        )}
      </DashboardSectionCard>
    </div>
  );
}
