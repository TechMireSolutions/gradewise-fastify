"use client";

import { useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import useInstructorAnalyticsStore from "@/features/instructor-analytics/store.js";
import { scrollToElement } from "@/utils/scrollToElement.js";

/** Id of the results section. Choosing an assessment opens its page at this section. */
export const RESULTS_SECTION_ID = "student-results";

export default function useAssessmentAnalytics() {
  const params = useParams();
  const router = useRouter();
  const assessmentId = Number(params?.id || params?.assessmentId) || null;
  const {
    loading,
    error,
    failedStep,
    assessments,
    assessmentsLoaded,
    students,
    studentQuestions,
    selectedStudentId,
    fetchAssessments,
    fetchAssessmentStudents,
    fetchStudentQuestions,
  } = useInstructorAnalyticsStore();
  const questionsRef = useRef(null);
  const requestedStudentId = useRef(null);

  useEffect(() => {
    fetchAssessments();
    if (assessmentId) fetchAssessmentStudents(assessmentId);
  }, [assessmentId, fetchAssessments, fetchAssessmentStudents]);

  const viewStudentAnswers = async (studentId) => {
    requestedStudentId.current = studentId;
    await fetchStudentQuestions(assessmentId, studentId);
    scrollToElement(questionsRef);
  };

  const retry = () => {
    if (!assessmentsLoaded) fetchAssessments();
    if (failedStep === "answers") viewStudentAnswers(requestedStudentId.current);
    else if (assessmentId) fetchAssessmentStudents(assessmentId);
  };

  return {
    assessmentId,
    assessments,
    assessmentsLoaded,
    selectedAssessment: assessments.find((item) => item.id === assessmentId) ?? null,
    students,
    studentQuestions: selectedStudentId ? studentQuestions : [],
    loading,
    error: failedStep ? error : null,
    failedStep,
    retry,
    questionsRef,
    viewStudentAnswers,
    selectAssessment: (id) => router.push(`/instructor/assessments/${id}/analytics#${RESULTS_SECTION_ID}`),
  };
}
