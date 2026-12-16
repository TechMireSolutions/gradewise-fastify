import apiClient from "@/lib/apiClient.js";

/* =========================
   Instructor / Assessment
========================= */

export const fetchInstructorAssessments = () =>
  apiClient.get("/assessments");

export const fetchAssessmentById = (assessmentId) =>
  apiClient.get(`/assessments/${assessmentId}`);

export const createAssessmentApi = (data) =>
  apiClient.post("/assessments", data);

export const updateAssessmentApi = (assessmentId, formData) =>
  apiClient.put(`/assessments/${assessmentId}`, formData);

export const deleteAssessmentApi = (assessmentId) =>
  apiClient.delete(`/assessments/${assessmentId}`);

export const cloneAssessmentApi = (assessmentId) =>
  apiClient.post(`/assessments/${assessmentId}/clone`);

/* =========================
   Physical Paper
========================= */
export const generatePhysicalPaperApi = (assessmentId, payload, config = {}) =>
  apiClient.post(`/assessments/${assessmentId}/print`, payload, { ...config, responseType: "blob" });

/* =========================
   Enrollment
========================= */

export const fetchEnrolledStudentsApi = (assessmentId) =>
  apiClient.get(`/assessments/${assessmentId}/enrolled-students`);

export const enrollStudentApi = (assessmentId, email) =>
  apiClient.post(`/assessments/${assessmentId}/enroll`, { email });

export const unenrollStudentApi = (assessmentId, studentId) =>
  apiClient.delete(
    `/assessments/${assessmentId}/enroll/${studentId}`
  );

/* =========================
   Student Side
========================= */

/* =========================
   Preview / AI
========================= */

export const fetchPreviewQuestionsApi = (assessmentId, language) =>
  apiClient.get(`/assessments/${assessmentId}/preview-questions`, {
    params: language ? { language } : undefined,
    // Each preview is a full paper of AI calls; never re-send it automatically.
    skipRetry: true,
  });

export const fetchAIPromptApi = (assessmentId, language) =>
  apiClient.get(`/assessments/${assessmentId}/ai-prompt`, {
    params: language ? { language } : undefined,
  });
