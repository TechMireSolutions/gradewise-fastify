"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useAuthStore from "@/features/auth/store.js";
import { chooseSourcePartsApi, fetchSourcePartsApi, fetchSourcesApi, readSourceAgainApi } from "@/features/assessments/api.js";
import useSaveActions from "./useSaveActions.js";

/** First part of every query key here. */
const SOURCES_KEY = "assessment-sources";
const REFRESH_MS = 4_000;

export const isBeingRead = ({ status }) => status === "waiting" || status === "reading";

/** What was read from each link. Looks again by itself until all of them are done. */
export function useSources(assessmentId, { enabled = true } = {}) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [SOURCES_KEY, userId, String(assessmentId)],
    queryFn: async () => (await fetchSourcesApi(assessmentId)).data.data,
    enabled: enabled && Boolean(assessmentId),
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data?.some(isBeingRead) ? REFRESH_MS : false),
  });
}

/** One page of the parts of a source. */
export function useSourceParts(assessmentId, sourceId, params) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [SOURCES_KEY, userId, String(assessmentId), String(sourceId), params],
    queryFn: async () => (await fetchSourcePartsApi(assessmentId, sourceId, params)).data.data,
    staleTime: 0,
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) => (state.data && isBeingRead(state.data.source) ? REFRESH_MS : false),
  });
}

export function useSourceActions(assessmentId) {
  const { isBusy, attempt } = useSaveActions([SOURCES_KEY]);
  return {
    isBusy,
    readAgain: (sourceId) => attempt(readSourceAgainApi(assessmentId, sourceId), "Reading this source again."),
    chooseParts: (sourceId, partIds, use) =>
      attempt(chooseSourcePartsApi(assessmentId, sourceId, partIds, use), use ? "Exams use this again." : "Exams no longer use this."),
  };
}
