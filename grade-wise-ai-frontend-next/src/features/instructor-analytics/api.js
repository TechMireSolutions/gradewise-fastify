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

export const fetchInstructorOverviewAPI = () =>
  apiClient.get("/instructor-analytics");
