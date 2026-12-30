"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchByokPolicyApi } from "@/features/ai-config/api.js";
import {
  deleteGeminiKeyApi,
  getGeminiKeyStatusApi,
  saveGeminiKeyApi,
  testSavedGeminiKeyApi,
} from "@/features/auth/api.js";
import {
  deleteStudentGeminiKeyApi,
  getStudentGeminiKeyStatusApi,
  saveStudentGeminiKeyApi,
  testSavedStudentGeminiKeyApi,
} from "@/features/student-assessment/api.js";

export const BYOK_POLICY_QUERY_KEY = ["byok-policy"];

/** Requests for a user's own saved Gemini key. The names match the roles in the BYOK policy. */
export const SAVED_GEMINI_KEY = {
  instructor: {
    queryKey: ["gemini-key-status"],
    getStatus: getGeminiKeyStatusApi,
    save: saveGeminiKeyApi,
    remove: deleteGeminiKeyApi,
    test: testSavedGeminiKeyApi,
  },
  student: {
    queryKey: ["student-gemini-key-status"],
    getStatus: getStudentGeminiKeyStatusApi,
    save: saveStudentGeminiKeyApi,
    remove: deleteStudentGeminiKeyApi,
    test: testSavedStudentGeminiKeyApi,
  },
};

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

/** Whether the signed-in user has a saved key; `owner` is "instructor" or "student". */
export function useGeminiKeyStatus(owner, options = {}) {
  const { queryKey, getStatus } = SAVED_GEMINI_KEY[owner];
  return useQuery({
    queryKey,
    queryFn: async () => {
      const response = await getStatus();
      return response.data?.data ?? { hasGeminiApiKey: false };
    },
    staleTime: 30_000,
    ...options,
  });
}
