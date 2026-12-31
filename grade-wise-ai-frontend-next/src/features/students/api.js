import apiClient from "@/lib/apiClient.js";

/**
 * Which addresses are new, already registered, or cannot be used: privately those of accounts that
 * are not a student's, in an institute those of its staff. Saves nothing.
 */
export const checkImportEmailsApi = (emails, instituteId) =>
  apiClient.post("/students/import/check", { emails, instituteId });

/**
 * `payload`: `students` (name, email and, in an institute, `rollNumber`), `signInMethod`, and either
 * an `assessmentId` or an `instituteId` with an optional `classId`.
 */
export const importStudentsApi = (payload) => apiClient.post("/students/import", payload);

/** A new link or temporary password for students who have not signed in yet. */
export const reissueSignInApi = (studentIds, signInMethod, instituteId) =>
  apiClient.post("/students/reissue", { studentIds, signInMethod, instituteId });
