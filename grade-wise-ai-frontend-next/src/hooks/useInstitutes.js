"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { hasRole } from "@/config/roles.js";
import useAuthStore from "@/features/auth/store.js";
import {
  fetchAllInstitutesApi,
  fetchClassesApi,
  fetchInstituteApi,
  fetchInstituteStudentsApi,
  fetchMyInstitutesApi,
  fetchStaffApi,
} from "@/features/institutes/api.js";

/** First part of every query key here. Invalidate it after any change to an institute. */
export const INSTITUTES_KEY = "institutes";

const NONE = [];
const asList = (data) => (Array.isArray(data) ? data : NONE);

/** The user's id is in the key, so that nobody sees what the last person at this computer loaded. */
function useInstituteQuery(parts, request, options) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: [INSTITUTES_KEY, userId, ...parts],
    queryFn: async () => (await request()).data.data,
    ...options,
  });
}

/** The institutes where the signed-in person works: usually none or one. */
export function useMyInstitutes() {
  const role = useAuthStore((state) => state.user?.role);
  const query = useInstituteQuery(["mine"], fetchMyInstitutesApi, { enabled: hasRole(role, "instructor") });
  return { ...query, institutes: asList(query.data) };
}

export function useAllInstitutes() {
  const query = useInstituteQuery(["all"], fetchAllInstitutesApi, { staleTime: 0 });
  return { ...query, institutes: asList(query.data) };
}

export const useInstitute = (instituteId) =>
  useInstituteQuery([String(instituteId)], () => fetchInstituteApi(instituteId), { enabled: Boolean(instituteId), staleTime: 0 });

/** Without an `instituteId` it stays idle, as for private assessments. */
export function useInstituteClasses(instituteId) {
  const query = useInstituteQuery([String(instituteId), "classes"], () => fetchClassesApi(instituteId), {
    enabled: Boolean(instituteId),
  });
  return { ...query, classes: asList(query.data) };
}

export const useInstituteStaff = (instituteId) =>
  useInstituteQuery([String(instituteId), "staff"], () => fetchStaffApi(instituteId));

export const useInstituteStudents = (instituteId, params) =>
  useInstituteQuery([String(instituteId), "students", params], () => fetchInstituteStudentsApi(instituteId, params), {
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
