import apiClient from "@/lib/apiClient.js";

/* =========================
   Assessment Taking
========================= */

export const startAssessmentApi = (assessmentId, payload) =>
  apiClient.post(`/taking/assessments/${assessmentId}/start`, payload);

export const getAssessmentStatusApi = (assessmentId, attemptId) =>
  apiClient.get(`/taking/assessments/${assessmentId}/attempts/${attemptId}/status`);

export const submitAssessmentApi = (assessmentId, payload) =>
  apiClient.post(`/taking/assessments/${assessmentId}/submit`, payload);

export const getSubmissionDetailsApi = (submissionId) =>
  apiClient.get(`/taking/submissions/${submissionId}`);

export const testGeminiKeyApi = (apiKey, model) =>
  apiClient.post("/taking/byok/test", {
    apiKey,
    ...(model ? { model } : {}),
  });
