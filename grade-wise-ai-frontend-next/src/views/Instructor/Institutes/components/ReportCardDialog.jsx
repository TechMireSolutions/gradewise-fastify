"use client";

import AnalyticsTable from "@/components/analytics/AnalyticsTable.jsx";
import ProgressChart from "@/components/analytics/ProgressChart.jsx";
import ReportCardButton from "@/components/analytics/ReportCardButton.jsx";
import ResultFigures from "@/components/analytics/ResultFigures.jsx";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { DialogShell, ErrorState } from "@/components/ui/index.js";
import { useInstituteStudentReport } from "@/hooks/useAnalytics.js";
import { toResultPoints } from "@/utils/analytics.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { describeExam, describeResult } from "@/utils/reportCard.js";
import { formatDate } from "@/utils/formatDate.js";

const EXAM_COLUMNS = [
  { header: "Exam", value: ({ title }) => title },
  { header: "Result", value: describeExam },
];
const RESULT_COLUMNS = [
  { header: "Assessment", value: ({ title }) => title },
  { header: "Date", value: ({ completedAt }) => formatDate(completedAt) },
  { header: "Result", value: describeResult },
];

/** What one student may see of their results at this institute, ready to save or print. */
export default function ReportCardDialog({ institute, student, onClose }) {
  const { data: report, isError, error, isFetching, refetch } = useInstituteStudentReport(institute.id, student.id);
  return (
    <DialogShell isOpen onClose={onClose} title={<bdi>{student.name}</bdi>} subtitle={`Report card of ${institute.name}`} maxWidth="max-w-3xl">
      <div className="p-4 sm:p-6">
        {isError && !report ? (
          <ErrorState title="Could not load the report card" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
        ) : !report ? (
          <CardListSkeleton count={2} />
        ) : (
          <>
            <ResultFigures figures={report} isOwn className="mb-6 sm:mb-6" />
            <div className="mb-6">
              <ProgressChart points={toResultPoints(report.results)} label={`Results of ${student.name}`} detailColumn="Assessment" />
            </div>
            <AnalyticsTable title="Exams" columns={EXAM_COLUMNS} rows={report.exams} />
            <AnalyticsTable title="Assessments" columns={RESULT_COLUMNS} rows={report.results} getKey={({ attemptId }) => attemptId} />
            <ReportCardButton report={report} instituteName={institute.name} />
          </>
        )}
      </div>
    </DialogShell>
  );
}
