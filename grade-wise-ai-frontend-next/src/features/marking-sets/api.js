import apiClient from "@/lib/apiClient.js";

/** First part of the key of every query for marking sets. */
export const MARKING_SETS_KEY = "marking-sets";

/** With an `instituteId` the sets are that institute's, without one the signed-in person's own. */
const url = (instituteId, rest = "") => `${instituteId ? `/institutes/${instituteId}` : ""}/marking-sets${rest}`;

export const fetchMarkingSetsApi = (instituteId) => apiClient.get(url(instituteId));

/** `set`: `name`, `questionType`, `positiveMarks`, `negativeMarks` and `marking`. */
export const createMarkingSetApi = (instituteId, set) => apiClient.post(url(instituteId), set);

export const updateMarkingSetApi = (instituteId, setId, set) => apiClient.put(url(instituteId, `/${setId}`), set);

export const deleteMarkingSetApi = (instituteId, setId) => apiClient.delete(url(instituteId, `/${setId}`));
