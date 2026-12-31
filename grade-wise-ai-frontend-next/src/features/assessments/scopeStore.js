import { useMemo } from "react";
import { create } from "zustand";
import useAuthStore from "@/features/auth/store.js";
import { hasRole } from "@/config/roles.js";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";

const MINE = { value: "mine", label: "My exams", params: undefined };

const useScopeStore = create((set) => ({
  scope: MINE.value,
  setScope: (scope) => set({ scope }),
}));

/**
 * Whose assessments the lists show: the user's own, those of an institute they manage, or
 * everyone's for site admins. Shared by the pages, and reset by a reload. `params` go to the API.
 */
export default function useAssessmentScope() {
  const { scope, setScope } = useScopeStore();
  const canSeeAll = useAuthStore((state) => hasRole(state.user?.role, "admin"));
  const { institutes } = useMyInstitutes();

  const options = useMemo(
    () => [
      MINE,
      ...institutes
        .filter(({ canManage }) => canManage)
        .map(({ id, name }) => ({ value: `institute-${id}`, label: name, params: { scope: "institute", instituteId: id } })),
      ...(canSeeAll ? [{ value: "all", label: "All instructors", params: { scope: "all" } }] : []),
    ],
    [institutes, canSeeAll]
  );
  const { value, params } = options.find((option) => option.value === scope) ?? MINE;
  return { scope: value, params, setScope, options };
}
