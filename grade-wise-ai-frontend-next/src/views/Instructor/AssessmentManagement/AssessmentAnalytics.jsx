"use client";

import { useState, useEffect, useRef } from "react";
import { FaChartBar, FaArrowUp } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { fab, page, pageInner } from "@/lib/ui.js";
import { ErrorState } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import PageHeader from "@/components/layout/PageHeader.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { scrollToElement } from "@/utils/scrollToElement.js";
import useAssessmentAnalytics, { RESULTS_SECTION_ID } from "./hooks/useAssessmentAnalytics.js";
import AnalyticsAssessmentPicker from "./components/AnalyticsAssessmentPicker.jsx";
import AnalyticsStudentTable from "./components/AnalyticsStudentTable.jsx";
import AnalyticsQuestionReview from "./components/AnalyticsQuestionReview.jsx";

export default function AssessmentAnalytics() {
  const analytics = useAssessmentAnalytics();
  const { assessmentId, assessmentsLoaded, students, studentQuestions, loading, error, failedStep } = analytics;
  const [showScrollTop, setShowScrollTop] = useState(false);
  const topRef = useRef(null);
  const assessmentsRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const errorState = (
    <ErrorState title="Could not load analytics" message={error} onRetry={analytics.retry} retrying={loading} className="mb-8" />
  );

  return (
    <div className={page} ref={topRef}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Assessment Analytics"
          description="See who has finished, how they scored, and how each question was answered."
          icon={FaChartBar}
        />

        <div ref={assessmentsRef} className="scroll-mt-24 mb-8">
          {assessmentsLoaded ? (
            <AnalyticsAssessmentPicker
              assessments={analytics.assessments}
              selectedAssessmentId={assessmentId}
              onSelectAssessment={analytics.selectAssessment}
            />
          ) : error ? (
            errorState
          ) : (
            <CardListSkeleton count={3} />
          )}
        </div>

        {assessmentsLoaded && error && errorState}

        {assessmentId && (
          <section id={RESULTS_SECTION_ID} aria-label="Student results" className="scroll-mt-24">
            {loading && students.length === 0 ? (
              <CardListSkeleton count={3} />
            ) : (
              (!error || failedStep === "answers") && (
                <AnalyticsStudentTable
                  students={students}
                  assessmentTitle={analytics.selectedAssessment?.title}
                  onViewStudentAnswers={analytics.viewStudentAnswers}
                />
              )
            )}
          </section>
        )}

        {studentQuestions.length > 0 && (
          <div ref={analytics.questionsRef} className="scroll-mt-24">
            <AnalyticsQuestionReview
              studentQuestions={studentQuestions}
              onScrollToAssessments={() => scrollToElement(assessmentsRef)}
            />
          </div>
        )}
      </MainLandmark>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => scrollToElement(topRef)}
          className={cn(fab, "animate-fade-in")}
          aria-label="Scroll to top"
        >
          <FaArrowUp className="text-xl" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
