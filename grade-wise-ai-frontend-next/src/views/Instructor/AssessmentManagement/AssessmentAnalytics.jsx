"use client";

import { useState, useEffect, useRef } from "react";
import { FaArrowUp } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { fab, page, pageInner } from "@/lib/ui.js";
import { ErrorState } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import PageHeader from "@/components/layout/PageHeader.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { scrollToElement } from "@/utils/scrollToElement.js";
import useAssessmentAnalytics, { RESULTS_SECTION_ID } from "./hooks/useAssessmentAnalytics.js";
import AssessmentScopeSwitch from "./components/AssessmentScopeSwitch.jsx";
import AnalyticsAssessmentPicker from "./components/AnalyticsAssessmentPicker.jsx";
import AnalyticsStudentTable from "./components/AnalyticsStudentTable.jsx";
import AnswersToReview from "./components/AnswersToReview.jsx";
import AnalyticsQuestionReview from "./components/AnalyticsQuestionReview.jsx";

export default function AssessmentAnalytics() {
  const analytics = useAssessmentAnalytics();
  const { assessmentId, assessmentsLoaded, students, studentAnswers, selectedStudent } = analytics;
  const { assessmentsStatus, studentsStatus, answersStatus } = analytics;
  const [showScrollTop, setShowScrollTop] = useState(false);
  const topRef = useRef(null);
  const assessmentsRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className={page} ref={topRef}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Assessment Analytics"
          description="See who has finished, how they scored, and how each question was answered."
        />

        <div ref={assessmentsRef} className="scroll-mt-24 mb-8">
          <AssessmentScopeSwitch className="mb-4" />
          {assessmentsLoaded && (
            <AnalyticsAssessmentPicker
              assessments={analytics.assessments}
              selectedAssessmentId={assessmentId}
              showOwner={analytics.showsOthers}
              onSelectAssessment={analytics.selectAssessment}
            />
          )}
          {assessmentsStatus.error ? (
            <ErrorState
              title={analytics.showsOthers ? "Could not load the assessments" : "Could not load your assessments"}
              message={assessmentsStatus.error}
              onRetry={analytics.retryAssessments}
              className={cn(assessmentsLoaded && "mt-6")}
            />
          ) : (
            !assessmentsLoaded && <CardListSkeleton count={3} />
          )}
        </div>

        {analytics.reviewsError ? (
          <ErrorState
            title="Could not load the answers to review"
            message={analytics.reviewsError}
            onRetry={analytics.retryReviews}
            className="mb-8"
          />
        ) : (
          analytics.reviews && (
            <AnswersToReview
              key={assessmentId}
              reviews={analytics.reviews}
              onConfirm={analytics.confirmMark}
              onChangeMark={analytics.changeMark}
            />
          )
        )}

        {assessmentId && (
          <section id={RESULTS_SECTION_ID} aria-label="Student results" className="scroll-mt-24">
            {studentsStatus.loading ? (
              <CardListSkeleton count={3} />
            ) : studentsStatus.error ? (
              <ErrorState
                title="Could not load student results"
                message={studentsStatus.error}
                onRetry={analytics.retryStudents}
                className="mb-8"
              />
            ) : (
              <AnalyticsStudentTable
                students={students}
                assessmentTitle={analytics.selectedAssessment?.title}
                onViewStudentAnswers={analytics.viewStudentAnswers}
                onDownloadReport={analytics.downloadReport}
                loadingStudentId={answersStatus.loading ? selectedStudent?.studentId : null}
              />
            )}
          </section>
        )}

        {selectedStudent && answersStatus.error && (
          <ErrorState
            title={`Could not load the answers of ${selectedStudent.name}`}
            message={answersStatus.error}
            onRetry={analytics.retryAnswers}
            className="mb-8"
          />
        )}

        {studentAnswers?.questions.length > 0 && (
          <div ref={analytics.questionsRef} className="scroll-mt-24">
            <AnalyticsQuestionReview
              answers={studentAnswers}
              studentName={selectedStudent?.name}
              onChangeMark={(questionId, mark) => analytics.changeMark(studentAnswers.attemptId, questionId, mark)}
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
