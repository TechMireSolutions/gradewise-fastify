"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchByokPolicyApi } from "@/features/ai-config/api.js";
import { getGeminiKeyStatusApi } from "@/features/auth/api.js";
import { getStudentGeminiKeyStatusApi } from "@/features/student-assessment/api.js";

export const BYOK_POLICY_QUERY_KEY = ["byok-policy"];
export const GEMINI_KEY_STATUS_QUERY_KEY = ["gemini-key-status"];
export const STUDENT_GEMINI_KEY_STATUS_QUERY_KEY = ["student-gemini-key-status"];

export function useByokPolicy(options = {}) {
  return useQuery({
    queryKey: BYOK_POLICY_QUERY_KEY,
    queryFn: async () => {
      const response = await fetchByokPolicyApi();
      return response.data?.data ?? null;
    },
    staleTime: 30_000,
    ...options,
  });
}

export function useGeminiKeyStatus(options = {}) {
  return useQuery({
    queryKey: GEMINI_KEY_STATUS_QUERY_KEY,
    queryFn: async () => {
      const response = await getGeminiKeyStatusApi();
      return response.data?.data ?? { hasGeminiApiKey: false };
    },
    staleTime: 30_000,
    ...options,
  });
}

export function useStudentGeminiKeyStatus(options = {}) {
  return useQuery({
    queryKey: STUDENT_GEMINI_KEY_STATUS_QUERY_KEY,
    queryFn: async () => {
      const response = await getStudentGeminiKeyStatusApi();
      return response.data?.data ?? { hasGeminiApiKey: false };
    },
    staleTime: 60_000,
    ...options,
  });
}
