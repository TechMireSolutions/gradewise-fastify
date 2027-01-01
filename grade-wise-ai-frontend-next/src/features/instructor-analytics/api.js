import apiClient from "@/lib/apiClient.js";

/** `params` come from `useAssessmentScope`: undefined for the user's own assessments. */
export const fetchInstructorAssessmentsAPI = (params) =>
  apiClient.get("/instructor-analytics/assessments", { params });

export const fetchAssessmentStudentsAPI = (assessmentId) =>
  apiClient.get(`/instructor-analytics/assessment/${assessmentId}/students`);

export const fetchStudentQuestionsAPI = (assessmentId, studentId) =>
  apiClient.get(
    `/instructor-analytics/assessment/${assessmentId}/student/${studentId}/questions`
  );

/** `mark` is `{ score }` or, for a question with criteria, `{ criteria: [marks] }`, with an optional `reason`. */
export const changeMarkAPI = (attemptId, questionId, mark) =>
  apiClient.put(`/instructor-analytics/attempts/${attemptId}/questions/${questionId}/mark`, mark);

/** The long answers that wait for a teacher: `{ total, isHolding, refusal, answers }`. */
export const fetchReviewsAPI = (assessmentId) => apiClient.get(`/instructor-analytics/assessment/${assessmentId}/reviews`);

export const confirmMarkAPI = (attemptId, questionId) =>
  apiClient.post(`/instructor-analytics/attempts/${attemptId}/questions/${questionId}/review`);

export const fetchInstructorOverviewAPI = () =>
  apiClient.get("/instructor-analytics");
