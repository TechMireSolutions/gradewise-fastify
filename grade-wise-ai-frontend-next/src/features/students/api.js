import apiClient from "@/lib/apiClient.js";

/**
 * Whether each student is "new", "existing" or "unavailable", in the order of the list: privately
 * accounts that are not a student's cannot be used, in an institute those of its staff. Saves nothing.
 */
export const checkImportStudentsApi = (students, instituteId) =>
  apiClient.post("/students/import/check", { students, instituteId });

/**
 * `payload`: `students` (name and email; in an institute a `rollNumber` with or instead of the email), `signInMethod`, and either
 * an `assessmentId` or an `instituteId` with an optional `classId`.
 */
export const importStudentsApi = (payload) => apiClient.post("/students/import", payload);

/** A new link or temporary password for students who have not signed in yet, or whom the institute registered without email. */
export const reissueSignInApi = (studentIds, signInMethod, instituteId) =>
  apiClient.post("/students/reissue", { studentIds, signInMethod, instituteId });
