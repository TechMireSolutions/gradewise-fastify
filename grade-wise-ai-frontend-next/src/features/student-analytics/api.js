import apiClient from "@/lib/apiClient.js";

export const fetchAssessmentsAPI = () =>
  apiClient.get("/student-analytics/assessments");

export const fetchRecommendationsAPI = () =>
  apiClient.get("/student-analytics/recommendations");
