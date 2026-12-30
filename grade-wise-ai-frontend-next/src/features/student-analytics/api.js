import apiClient from "@/lib/apiClient.js";

export const fetchOverviewAPI = () =>
  apiClient.get("/student-analytics/overview");

export const fetchAssessmentsAPI = () =>
  apiClient.get("/student-analytics/assessments");
