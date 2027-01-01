import PdfDownloadButton from "@/components/analytics/PdfDownloadButton.jsx";
import { getAttemptSummary } from "@/utils/attemptSummary.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { FaChartBar } from "react-icons/fa";
import {
  DashboardSectionCard,
  DashboardStatCard,
  DashboardStatGrid,
} from "@/components/dashboard/shared/index.js";

export default function StudentAnalyticsSummary({ liveDetails }) {
  const { report, results, passages, language } = liveDetails;
  const { title, scorePercentage, correctCount, questionCount, pendingCount, timeTaken } = getAttemptSummary(liveDetails);

  return (
    <div className="mt-10 max-w-5xl mx-auto space-y-6">
      <DashboardSectionCard
        title={title}
        subtitle="Detailed Performance Summary"
        icon={FaChartBar}
        actions={
          report && (
            <PdfDownloadButton size="sm" onDownload={() => downloadStudentReport({ report, questions: results, passages, language })}>
              Download Report
            </PdfDownloadButton>
          )
        }
      >
        <DashboardStatGrid columns={3} className="mb-0">
          <DashboardStatCard
            label="Score"
            value={`${scorePercentage}%`}
          />
          <DashboardStatCard
            label="Time Taken"
            value={timeTaken}
          />
          <DashboardStatCard
            label="Correct Answers"
            value={questionCount > 0 ? `${correctCount} / ${questionCount}` : "—"}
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
