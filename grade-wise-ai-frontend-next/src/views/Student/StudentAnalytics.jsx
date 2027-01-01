"use client";

import { useState } from "react";
import { page, pageInner } from "@/lib/ui.js";
import useAuthStore from "@/features/auth/store.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { ErrorState, NoticeModal } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import useModal from "@/hooks/useModal.js";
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

export default function StudentAnalytics() {
  const user = useAuthStore((state) => state.user);
  const analytics = useStudentAnalytics();
  // One filter for the whole page, so that all figures on it are about the same exams.
  const filter = useSourceFilter(analytics.completed);
  const report = useMyReport(filter.source || "all");
  const examQuery = useMyExams();
  const exams = asList(examQuery.data).filter((exam) => !filter.source || getSource(exam).key === filter.source);
  const { attemptId, details, detailsError } = analytics;
  const [downloadLoading, setDownloadLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  const handleDownload = async () => {
    setDownloadLoading(true);
    try {
      await downloadStudentReport({ user, details });
    } catch (err) {
      console.error("Report generation error:", err);
      showModal("error", "Download Failed", "The report could not be created. Please try again.");
    } finally {
      setDownloadLoading(false);
    }
  };

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <div className="max-w-5xl mx-auto">
          <PageHeader
            eyebrow="Student Portal"
            title="My Results"
            description="See your scores, review your answers and download your report card."
          />
        </div>

        {filter.sources.length > 1 && (
          <div className="mx-auto mb-6 max-w-5xl">
            <SourceFilter id="results-source" filter={filter} />
          </div>
        )}
        <StudentProgress report={report.data} exams={exams} query={report} />
        <StudentExamResults exams={exams} query={examQuery} />
        {analytics.listError ? (
          <ErrorState
            title="Could not load your assessments"
            message={analytics.listError}
            onRetry={analytics.retryList}
            retrying={analytics.listRetrying}
            className="max-w-5xl mx-auto"
          />
        ) : (
          <StudentAnalyticsList
            assessments={filter.shown}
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
                className="mt-10 max-w-5xl mx-auto"
              />
            ) : details ? (
              <>
                <StudentAnalyticsSummary
                  liveDetails={details}
                  onDownloadReport={handleDownload}
                  downloadLoading={downloadLoading}
                />
                <StudentQuestionReview results={details.results} language={details.language} />
              </>
            ) : (
              <CardListSkeleton count={2} className="mt-10 max-w-5xl mx-auto" />
            )}
          </section>
        )}

        <StudentRecommendations items={report.data?.toStudy} />
      </MainLandmark>

      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
