"use client";

import { useState } from "react";
import { FaGraduationCap } from "react-icons/fa";
import { page, pageInner } from "@/lib/ui.js";
import useAuthStore from "@/features/auth/store.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { ErrorState, NoticeModal } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import useModal from "@/hooks/useModal.js";
import useStudentAnalytics from "./hooks/useStudentAnalytics.js";
import StudentAnalyticsList from "./components/StudentAnalyticsList.jsx";
import StudentAnalyticsSummary from "./components/StudentAnalyticsSummary.jsx";
import StudentQuestionReview from "./components/StudentQuestionReview.jsx";
import StudentRecommendations from "./components/StudentRecommendations.jsx";

export default function StudentAnalytics() {
  const user = useAuthStore((state) => state.user);
  const analytics = useStudentAnalytics();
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
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <div className="max-w-5xl mx-auto">
          <WelcomeBanner
            eyebrow="Student Portal"
            title="My Results"
            description="See your scores, review your answers and download a report for each assessment."
            icon={FaGraduationCap}
          />
        </div>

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
            assessments={analytics.completed}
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
                <StudentQuestionReview results={details.results} />
              </>
            ) : (
              <CardListSkeleton count={2} className="mt-10 max-w-5xl mx-auto" />
            )}
          </section>
        )}

        <StudentRecommendations items={analytics.recommendations} />
      </MainLandmark>

      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
