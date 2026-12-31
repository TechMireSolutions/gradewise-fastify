import apiClient from "@/lib/apiClient.js";

/** `scope` is "mine", or "all" for admins. */
export const fetchInstructorAssessmentsAPI = (scope) =>
  apiClient.get("/instructor-analytics/assessments", { params: scope === "all" ? { scope } : undefined });

export const fetchAssessmentStudentsAPI = (assessmentId) =>
  apiClient.get(`/instructor-analytics/assessment/${assessmentId}/students`);

export const fetchStudentQuestionsAPI = (assessmentId, studentId) =>
  apiClient.get(
    `/instructor-analytics/assessment/${assessmentId}/student/${studentId}/questions`
  );

export const fetchInstructorOverviewAPI = () =>
  apiClient.get("/instructor-analytics");
