import apiClient from "@/lib/apiClient.js";

export const fetchAssessmentsAPI = () =>
  apiClient.get("/student-analytics/assessments");

/** The exams with several subjects this student takes, each with their own result once it is released. */
export const fetchExamResultsAPI = () =>
  apiClient.get("/student-analytics/exams");

export const fetchRecommendationsAPI = () =>
  apiClient.get("/student-analytics/recommendations");
