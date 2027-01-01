import apiClient from "@/lib/apiClient.js";

/** Averages and results, calculated by the server. `source` is a key of `getSource`, "private" or "all". */
export const fetchMyReportApi = (source) => apiClient.get("/student-analytics/report", { params: { source } });

/** `params`: `source` and `period`. */
export const fetchTeacherSummaryApi = (params) => apiClient.get("/instructor-analytics/summary", { params });

/** `params`: `period` and `classId`. */
export const fetchInstituteAnalyticsApi = (instituteId, params) => apiClient.get(`/institutes/${instituteId}/analytics`, { params });

/** What one student may see of their own results at this institute. */
export const fetchInstituteStudentReportApi = (instituteId, studentId) =>
  apiClient.get(`/institutes/${instituteId}/analytics/students/${studentId}`);

export const fetchSiteAnalyticsApi = (period) => apiClient.get("/admin/analytics", { params: { period } });
