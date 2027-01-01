"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchActivityAPI } from "@/features/admin/api.js";
import useAuthStore from "@/features/auth/store.js";

/** Invalidate it after anything the log records. */
export const ACTIVITY_KEY = "admin-activity";

/** One page of what site admins did, newest first: `{ entries, total }`. */
export default function useActivity({ page = 1, limit }) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [ACTIVITY_KEY, userId, page, limit],
    queryFn: async () => (await fetchActivityAPI({ page, limit })).data.data,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}
