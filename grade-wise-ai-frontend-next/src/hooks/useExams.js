"use client";

import { useQuery } from "@tanstack/react-query";
import useAuthStore from "@/features/auth/store.js";
import { fetchExamApi, fetchExamResultsApi, fetchExamsApi, fetchExamStudentsApi } from "@/features/exams/api.js";

/** First part of every query key here. Invalidate it after any change to an exam. */
export const EXAMS_KEY = "exams";

/** The user's id is in the key, so that nobody sees what the last person at this computer loaded. */
function useExamQuery(parts, request, options) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [EXAMS_KEY, userId, ...parts],
    queryFn: async () => (await request()).data.data,
    staleTime: 0,
    ...options,
  });
}

/** The exams of an institute, or without an id the user's private ones. */
export const useExams = (instituteId) =>
  useExamQuery(["list", instituteId ? String(instituteId) : "private"], () => fetchExamsApi(instituteId));

export const useExam = (examId) => useExamQuery([String(examId)], () => fetchExamApi(examId), { enabled: Boolean(examId) });

export const useExamStudents = (examId) => useExamQuery([String(examId), "students"], () => fetchExamStudentsApi(examId));

export const useExamResults = (examId, options) =>
  useExamQuery([String(examId), "results"], () => fetchExamResultsApi(examId), options);
