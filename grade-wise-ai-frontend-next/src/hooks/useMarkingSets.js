"use client";

import { useQuery } from "@tanstack/react-query";
import useAuthStore from "@/features/auth/store.js";
import {
  createMarkingSetApi,
  deleteMarkingSetApi,
  fetchMarkingSetsApi,
  MARKING_SETS_KEY,
  updateMarkingSetApi,
} from "@/features/marking-sets/api.js";
import useSaveActions from "./useSaveActions.js";

const NONE = [];
const asList = (data) => (Array.isArray(data) ? data : NONE);

/** An institute's marking sets, or with null the signed-in person's own. `isFixed`: this person must use them. */
export function useMarkingSets(instituteId = null, { enabled = true } = {}) {
  const userId = useAuthStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: [MARKING_SETS_KEY, userId, instituteId],
    queryFn: async () => (await fetchMarkingSetsApi(instituteId)).data.data,
    enabled: enabled && Boolean(userId),
  });
  return {
    sets: asList(instituteId ? query.data?.sets : query.data),
    isFixed: query.data?.isFixed === true,
    isLoading: query.isLoading,
    hasFailed: query.isError,
    reload: query.refetch,
  };
}

/** Changes to those sets. Each resolves to the reply, and rejects with the server's error. */
export function useMarkingSetActions(instituteId = null) {
  const { isBusy, save } = useSaveActions([MARKING_SETS_KEY]);
  return {
    isBusy,
    create: (set) => save(createMarkingSetApi(instituteId, set), `Marking set “${set.name}” saved.`),
    update: (id, set) => save(updateMarkingSetApi(instituteId, id, set), `Marking set “${set.name}” saved.`),
    remove: ({ id, name }) => save(deleteMarkingSetApi(instituteId, id), `Marking set “${name}” deleted.`),
  };
}

/** What a teacher may choose from in the blocks of one assessment. Without an `instituteId` it is private. */
export function useMarkingChoices(instituteId) {
  const mine = useMarkingSets();
  const institute = useMarkingSets(instituteId ?? null, { enabled: Boolean(instituteId) });
  return {
    mySets: mine.sets,
    instituteSets: instituteId ? institute.sets : NONE,
    isFixed: Boolean(instituteId) && institute.isFixed,
    hasFailed: mine.hasFailed || institute.hasFailed,
    reload: () => Promise.all([mine.reload(), instituteId && institute.reload()]),
  };
}
