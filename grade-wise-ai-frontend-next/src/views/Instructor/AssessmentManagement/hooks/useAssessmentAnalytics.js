"use client";

import { useCallback, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentScope from "@/features/assessments/scopeStore.js";
import useInstructorAnalyticsStore from "@/features/instructor-analytics/store.js";
import { scrollToElement } from "@/utils/scrollToElement.js";
import { downloadStudentReport } from "@/utils/studentReport.js";

/** Id of the results section. Choosing an assessment opens its page at this section. */
export const RESULTS_SECTION_ID = "student-results";

export default function useAssessmentAnalytics() {
  const params = useParams();
  const router = useRouter();
  const assessmentId = Number(params?.id || params?.assessmentId) || null;
  const {
    sections,
    assessments,
    assessmentsLoaded,
    students,
    studentAnswers,
    selectedAssessmentId,
    selectedStudentId,
    fetchAssessments,
    fetchAssessmentStudents,
    fetchStudentQuestions,
    getStudentAnswers,
    changeMark,
    confirmMark,
    reviews,
    fetchReviews,
  } = useInstructorAnalyticsStore();
  const { scope, params: scopeParams } = useAssessmentScope();
  const loadAssessments = useCallback(() => fetchAssessments({ scope, params: scopeParams }), [scope, scopeParams, fetchAssessments]);
  const questionsRef = useRef(null);

  useEffect(() => {
    loadAssessments();
  }, [assessmentId, loadAssessments]);

  useEffect(() => {
    if (!assessmentId) return;
    fetchAssessmentStudents(assessmentId);
    fetchReviews(assessmentId);
  }, [assessmentId, fetchAssessmentStudents, fetchReviews]);

  const viewStudentAnswers = async (studentId) => {
    const isShown = await fetchStudentQuestions(assessmentId, studentId);
    if (isShown) scrollToElement(questionsRef);
  };

  const downloadReport = async (studentId) =>
    downloadStudentReport({ ...(await getStudentAnswers(assessmentId, studentId)), isTeacherCopy: true });

  // Until the effects above run, the store may still hold another assessment's results.
  const hasOwnResults = assessmentId !== null && selectedAssessmentId === assessmentId;

  return {
    assessmentId,
    assessments,
    assessmentsLoaded,
    assessmentsStatus: sections.assessments,
    retryAssessments: loadAssessments,
    showsOthers: scope !== "mine",
    selectedAssessment: assessments.find((item) => item.id === assessmentId) ?? null,
    students: hasOwnResults ? students : [],
    studentsStatus: hasOwnResults ? sections.students : { loading: true, error: null },
    retryStudents: () => fetchAssessmentStudents(assessmentId),
    selectedStudent: hasOwnResults ? (students.find((item) => item.studentId === selectedStudentId) ?? null) : null,
    studentAnswers: hasOwnResults ? studentAnswers : null,
    answersStatus: sections.answers,
    retryAnswers: () => viewStudentAnswers(selectedStudentId),
    questionsRef,
    viewStudentAnswers,
    downloadReport,
    changeMark,
    reviews: hasOwnResults ? reviews : null,
    reviewsError: hasOwnResults ? sections.reviews.error : null,
    retryReviews: () => fetchReviews(assessmentId),
    confirmMark,
    selectAssessment: (id) => router.push(`/instructor/assessments/${id}/analytics#${RESULTS_SECTION_ID}`),
  };
}
