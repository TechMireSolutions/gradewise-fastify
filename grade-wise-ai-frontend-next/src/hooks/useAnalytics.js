"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useAuthStore from "@/features/auth/store.js";
import {
  fetchInstituteAnalyticsApi,
  fetchInstituteStudentReportApi,
  fetchMyReportApi,
  fetchSiteAnalyticsApi,
  fetchTeacherSummaryApi,
} from "@/features/analytics/api.js";
import { fetchExamResultsAPI } from "@/features/student-analytics/api.js";

const GRADING_POLL_MS = 10_000;

/** The user's id is in the key, so that nobody sees what the last person at this computer loaded. */
function useAnalyticsQuery(parts, request, options) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: ["analytics", userId, ...parts],
    queryFn: async () => (await request()).data.data,
    staleTime: 0,
    ...options,
  });
}

/** The signed-in person's own results. Written answers are graded later, so it looks again while some are waiting. */
export const useMyReport = (source = "all") =>
  useAnalyticsQuery(["me", source], () => fetchMyReportApi(source), {
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.data?.grading > 0 ? GRADING_POLL_MS : false),
  });

/** The exams with several subjects this person takes, released or not. */
export const useMyExams = () => useAnalyticsQuery(["my-exams"], fetchExamResultsAPI);

export const useTeacherSummary = (source = "all", period = "all") =>
  useAnalyticsQuery(["teacher", source, period], () => fetchTeacherSummaryApi({ source, period }), {
    placeholderData: keepPreviousData,
  });

export const useInstituteAnalytics = (instituteId, { period, classId }) =>
  useAnalyticsQuery(
    ["institute", String(instituteId), period, classId],
    () => fetchInstituteAnalyticsApi(instituteId, { period, ...(classId && { classId }) }),
    { placeholderData: keepPreviousData }
  );

export const useInstituteStudentReport = (instituteId, studentId) =>
  useAnalyticsQuery(["institute", String(instituteId), "student", studentId], () => fetchInstituteStudentReportApi(instituteId, studentId));

export const useSiteAnalytics = (period = "all") =>
  useAnalyticsQuery(["site", period], () => fetchSiteAnalyticsApi(period), { placeholderData: keepPreviousData });
