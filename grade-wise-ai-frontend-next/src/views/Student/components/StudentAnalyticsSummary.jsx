import { cn } from "@/lib/cn.js";
import { btn } from "@/lib/ui.js";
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
  if (!liveDetails) return null;

  const { title, scorePercentage, correctCount, questionCount, timeTaken } = getAttemptSummary(liveDetails);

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
            className={cn(btn.primary, "px-4 py-2.5 text-xs inline-flex items-center gap-2")}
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
      </DashboardSectionCard>
    </div>
  );
}
