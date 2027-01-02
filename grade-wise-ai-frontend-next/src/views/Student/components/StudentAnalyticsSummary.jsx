import PdfDownloadButton from "@/components/analytics/PdfDownloadButton.jsx";
import { getAttemptSummary } from "@/utils/attemptSummary.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { cn } from "@/lib/cn.js";
import { redPen } from "@/lib/ui.js";

export default function StudentAnalyticsSummary({ liveDetails }) {
  const { report, results, passages, language } = liveDetails;
  const { title, scorePercentage, correctCount, questionCount, pendingCount, timeTaken } = getAttemptSummary(liveDetails);

  return (
    <div>
      <DashboardSectionCard
        title={title}
        subtitle="Detailed Performance Summary"
        actions={
          report && (
            <PdfDownloadButton size="sm" onDownload={() => downloadStudentReport({ report, questions: results, passages, language })}>
              Download Report
            </PdfDownloadButton>
          )
        }
      >
        <dl className="flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <dt className="text-sm text-muted-foreground">Score</dt>
            <dd className={cn(redPen, "text-5xl leading-tight")}>{scorePercentage}%</dd>
          </div>
          {[
            ["Correct Answers", questionCount > 0 ? `${correctCount} / ${questionCount}` : "—"],
            ["Time Taken", timeTaken],
          ].map(([label, value]) => (
            <div key={label} className="pb-1.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-xl font-medium text-foreground tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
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
