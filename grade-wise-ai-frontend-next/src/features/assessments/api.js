import apiClient from "@/lib/apiClient.js";

/* =========================
   Instructor / Assessment
========================= */

export const fetchInstructorAssessments = () =>
  apiClient.get("/assessments");

/** First part of the query key of lists that may hold other people's assessments. */
export const SCOPED_ASSESSMENTS_KEY = "scoped-assessments";

/** `params`: `{ scope: "all" }` for site admins, or `{ scope: "institute", instituteId }`. */
export const fetchScopedAssessmentsApi = (params) => apiClient.get("/assessments", { params });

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

/** Can this source link be read? The server downloads it, so this can take a while. */
export const checkLinkApi = (url) =>
  apiClient.post("/assessments/check-link", { url }, { timeout: 60_000 });

/* =========================
   Sources: what was read from the links
========================= */

export const fetchSourcesApi = (assessmentId) => apiClient.get(`/assessments/${assessmentId}/sources`);

/** `params`: `page`, and `show` as "all", "used" or "left_out". */
export const fetchSourcePartsApi = (assessmentId, sourceId, params) =>
  apiClient.get(`/assessments/${assessmentId}/sources/${sourceId}/parts`, { params });

/** Uses the parts in exams, or leaves them out. */
export const chooseSourcePartsApi = (assessmentId, sourceId, partIds, use) =>
  apiClient.put(`/assessments/${assessmentId}/sources/${sourceId}/choices`, { partIds, use });

export const readSourceAgainApi = (assessmentId, sourceId) =>
  apiClient.post(`/assessments/${assessmentId}/sources/${sourceId}/read-again`);

/* =========================
   My templates and draft
========================= */

export const fetchTemplatesApi = () => apiClient.get("/assessment-templates");

export const createTemplateApi = (template) => apiClient.post("/assessment-templates", template);

export const renameTemplateApi = (templateId, name) =>
  apiClient.put(`/assessment-templates/${templateId}`, { name });

export const deleteTemplateApi = (templateId) => apiClient.delete(`/assessment-templates/${templateId}`);

/** The signed-in instructor's unfinished new assessment, or null. */
export const fetchDraftApi = () => apiClient.get("/assessment-drafts/mine");

export const saveDraftApi = (draft) => apiClient.put("/assessment-drafts/mine", draft);

export const deleteDraftApi = () => apiClient.delete("/assessment-drafts/mine");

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

/** First part of the query key of every candidate list. Invalidate it when enrollments change. */
export const CANDIDATES_KEY = "enrollment-candidates";

export const fetchCandidatesApi = (assessmentId, params) =>
  apiClient.get(`/assessments/${assessmentId}/candidates`, { params });

/** Every match not enrolled yet, at most 1,000. */
export const fetchAllCandidatesApi = (assessmentId, params) =>
  apiClient.get(`/assessments/${assessmentId}/candidates/ids`, { params });

/** `classId` notes the class they take the exam with, in an institute. */
export const enrollStudentsApi = (assessmentId, studentIds, classId) =>
  apiClient.post(`/assessments/${assessmentId}/enrollments`, { studentIds, ...(classId && { classId: Number(classId) }) });

/** Lets the signed-in instructor or admin take an exam they manage. */
export const enrollMyselfApi = (assessmentId) => apiClient.post(`/assessments/${assessmentId}/enrollments/me`);

export const undoEnrollmentsApi = (assessmentId, studentIds) =>
  apiClient.post(`/assessments/${assessmentId}/enrollments/undo`, { studentIds });

export const unenrollStudentApi = (assessmentId, studentId) =>
  apiClient.delete(
    `/assessments/${assessmentId}/enroll/${studentId}`
  );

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
    // Building the prompt reads every source PDF again.
    skipRetry: true,
  });

/** Writes one new question. `payload`: `questionType`, `language` and the `existing` question texts. */
export const replaceQuestionApi = (assessmentId, payload) =>
  apiClient.post(`/assessments/${assessmentId}/preview-questions/replace`, payload, { skipRetry: true });

/* =========================
   Saved papers
========================= */

export const fetchPapersApi = (assessmentId) =>
  apiClient.get(`/assessments/${assessmentId}/papers`);

export const fetchPaperApi = (assessmentId, paperId) =>
  apiClient.get(`/assessments/${assessmentId}/papers/${paperId}`);

export const createPaperApi = (assessmentId, paper) =>
  apiClient.post(`/assessments/${assessmentId}/papers`, paper);

export const updatePaperApi = (assessmentId, paperId, paper) =>
  apiClient.put(`/assessments/${assessmentId}/papers/${paperId}`, paper);

export const markPaperDownloadedApi = (assessmentId, paperId) =>
  apiClient.post(`/assessments/${assessmentId}/papers/${paperId}/downloaded`);

export const deletePaperApi = (assessmentId, paperId) =>
  apiClient.delete(`/assessments/${assessmentId}/papers/${paperId}`);
