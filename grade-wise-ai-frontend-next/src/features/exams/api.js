import apiClient from "@/lib/apiClient.js";

/** Exams made of several assessments. */
const url = (examId, rest = "") => `/exams/${examId}${rest}`;

/** Without an `instituteId`: the signed-in person's private exams. */
export const fetchExamsApi = (instituteId) => apiClient.get("/exams", { params: instituteId ? { instituteId } : undefined });

export const fetchExamApi = (examId) => apiClient.get(url(examId));

/** `exam`: `title`, `releaseMode` ("manual" or "at_once") and, for an institute, `instituteId`. */
export const createExamApi = (exam) => apiClient.post("/exams", exam);

/** `changes`: `title`, `releaseMode` and `isReleased`. */
export const updateExamApi = (examId, changes) => apiClient.put(url(examId), changes);

export const deleteExamApi = (examId) => apiClient.delete(url(examId));

/** Everyone's results, with averages by subject. */
export const fetchExamResultsApi = (examId) => apiClient.get(url(examId, "/results"));

/** A new subject (`title`, `teacherId`, `opensAt`, `closesAt`, `passPercent`), or `{ assessmentId, passPercent }`. */
export const addSubjectApi = (examId, subject) => apiClient.post(url(examId, "/subjects"), subject);

export const updateSubjectApi = (examId, assessmentId, subject) =>
  apiClient.put(url(examId, `/subjects/${assessmentId}`), subject);

export const removeSubjectApi = (examId, assessmentId) => apiClient.delete(url(examId, `/subjects/${assessmentId}`));

/** Every student with the subjects they take. */
export const fetchExamStudentsApi = (examId) => apiClient.get(url(examId, "/students"));

/** `who`: `{ classId }` or `{ studentIds }`, with `subjectIds` when it is not for every subject. */
export const enrollInExamApi = (examId, who) => apiClient.post(url(examId, "/enrollments"), who);

/** Leaves out whoever has started. `who`: `{ studentIds, subjectIds }`. */
export const removeFromExamApi = (examId, who) => apiClient.post(url(examId, "/enrollments/remove"), who);
