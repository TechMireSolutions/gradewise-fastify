import apiClient from "@/lib/apiClient.js";

/** Which addresses are new, already registered, or not a student's. Saves nothing. */
export const checkImportEmailsApi = (emails) => apiClient.post("/students/import/check", { emails });

/** `payload`: `students` (name and email), `signInMethod` and an optional `assessmentId`. */
export const importStudentsApi = (payload) => apiClient.post("/students/import", payload);

/** A new link or temporary password for students who have not signed in yet. */
export const reissueSignInApi = (studentIds, signInMethod) =>
  apiClient.post("/students/reissue", { studentIds, signInMethod });
