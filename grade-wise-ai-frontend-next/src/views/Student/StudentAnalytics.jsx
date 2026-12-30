"use client";

import { page, pageInner } from "@/lib/ui.js";
import { useState, useEffect, useRef } from "react";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";
import useAuthStore from "@/features/auth/store.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getSubmissionDetailsApi } from "@/features/student-assessment/api.js";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useModal from "@/hooks/useModal.js";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import { FaGraduationCap } from "react-icons/fa";
import StudentAnalyticsList from "./components/StudentAnalyticsList.jsx";
import StudentAnalyticsSummary from "./components/StudentAnalyticsSummary.jsx";
import StudentQuestionReview from "./components/StudentQuestionReview.jsx";

export default function StudentAnalytics() {
  const user = useAuthStore((state) => state.user);
  const {
    assessments,
    selectedAssessment,
    loading,
    fetchAssessments,
    setSelectedAssessment,
  } = useStudentAnalyticsStore();

  const [showType, setShowType] = useState(null);
  const [liveDetails, setLiveDetails] = useState(null);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();
  const resultsRef = useRef(null);

  useEffect(() => {
    fetchAssessments().catch((err) => {
      showModal("error", "Could Not Load Results", getErrorMessage(err, "Please try again."));
    });
  }, [fetchAssessments, showModal]);

  const handleSeeResults = async (attemptId, assessmentId) => {
    const targetId = attemptId || assessmentId;
    setSelectedAssessment(targetId);
    setShowType("results");

    const fallbackItem = assessments.find(
      (a) => String(a.attemptId) === String(targetId) || String(a.id) === String(assessmentId)
    );
    if (fallbackItem) {
      setLiveDetails(fallbackItem);
    }

    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        resultsRef.current?.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "start",
        });
      });
    }

    try {
      const res = await getSubmissionDetailsApi(targetId);
      // The submission has no title of its own; the list item does.
      setLiveDetails({ title: fallbackItem?.title, ...(res.data?.data || {}) });
    } catch (err) {
      console.error("Live fetch error:", err);
    }
  };

  const handleDownload = async () => {
    if (!selectedAssessment || !liveDetails) return;
    try {
      setDownloadLoading(true);
      await downloadStudentReport({ user, details: liveDetails });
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
        <div className="max-w-5xl mx-auto mb-8 sm:mb-10">
          <WelcomeBanner
            eyebrow="Student Portal"
            title="My Analytics"
            description="Review your assessment outcomes, track historical scores, and export detailed performance reports."
            icon={FaGraduationCap}
          />
        </div>

        <StudentAnalyticsList
          assessments={assessments}
          selectedAssessment={selectedAssessment}
          onSeeResults={handleSeeResults}
          loading={loading && (!assessments || assessments.length === 0)}
        />

        {showType === "results" && liveDetails && (
          <div ref={resultsRef}>
            <StudentAnalyticsSummary
              liveDetails={liveDetails}
              onDownloadReport={handleDownload}
              downloadLoading={downloadLoading}
            />
            <StudentQuestionReview results={liveDetails.results} />
          </div>
        )}
      </MainLandmark>

      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
