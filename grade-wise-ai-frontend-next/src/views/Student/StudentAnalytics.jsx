"use client";

import { page, pageInnerNarrow } from "@/lib/ui.js";
import { ErrorState } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import ReportCardButton from "@/components/analytics/ReportCardButton.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { useMyExams, useMyReport } from "@/hooks/useAnalytics.js";
import { getSource } from "@/utils/studentAssessments.js";
import useSourceFilter from "./hooks/useSourceFilter.js";
import useStudentAnalytics from "./hooks/useStudentAnalytics.js";
import StudentAnalyticsList from "./components/StudentAnalyticsList.jsx";
import StudentAnalyticsSummary from "./components/StudentAnalyticsSummary.jsx";
import SourceFilter from "./components/SourceFilter.jsx";
import StudentProgress from "./components/StudentProgress.jsx";
import StudentExamResults from "./components/StudentExamResults.jsx";
import StudentQuestionReview from "./components/StudentQuestionReview.jsx";
import StudentRecommendations from "./components/StudentRecommendations.jsx";

const asList = (data) => (Array.isArray(data) ? data : []);

/** The marks first, with the answers of the chosen exam right below them, then totals and progress. */
export default function StudentAnalytics() {
  const analytics = useStudentAnalytics();
  // One filter for the whole page, so that all figures on it are about the same exams.
  const filter = useSourceFilter(analytics.completed);
  const report = useMyReport(filter.source || "all");
  const examQuery = useMyExams();
  const exams = asList(examQuery.data).filter((exam) => !filter.source || getSource(exam).key === filter.source);
  const { attemptId, details, detailsError } = analytics;

  return (
    <div className={page}>
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader title="My Results" description="See your scores, review your answers and download your report card.">
          {filter.sources.length > 1 && <SourceFilter id="results-source" filter={filter} />}
          {Boolean(report.data?.completed) && <ReportCardButton report={{ ...report.data, exams }} />}
        </PageHeader>

        {analytics.listError ? (
          <ErrorState
            title="Could not load your assessments"
            message={analytics.listError}
            onRetry={analytics.retryList}
            retrying={analytics.listRetrying}
            className="mb-8"
          />
        ) : (
          <StudentAnalyticsList
            assessments={filter.shown}
            results={report.data?.results}
            selectedAttemptId={attemptId}
            onSelect={analytics.selectAttempt}
            loading={analytics.listLoading}
          />
        )}

        {attemptId && (
          <section ref={analytics.resultsRef} aria-label="Selected results" className="scroll-mt-24">
            {detailsError ? (
              <ErrorState
                title="Could not load your results"
                message={detailsError}
                onRetry={analytics.retryDetails}
                retrying={analytics.detailsRetrying}
                className="mb-8"
              />
            ) : details ? (
              <>
                <StudentAnalyticsSummary liveDetails={details} />
                <StudentQuestionReview results={details.results} passages={details.passages} language={details.language} />
              </>
            ) : (
              <CardListSkeleton count={2} className="mb-8" />
            )}
          </section>
        )}

        <StudentExamResults exams={exams} query={examQuery} />
        <StudentProgress report={report.data} query={report} />
        <StudentRecommendations items={report.data?.toStudy} />
      </MainLandmark>
    </div>
  );
}
