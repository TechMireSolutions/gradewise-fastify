import { create } from "zustand";
import useAuthStore from "@/features/auth/store.js";
import { hasRole } from "@/config/roles.js";

const useScopeStore = create((set) => ({
  scope: "mine",
  setScope: (scope) => set({ scope }),
}));

/** Whose assessments the lists show: "mine", or "all" for admins who chose it. Shared by the pages, and reset by a reload. */
export default function useAssessmentScope() {
  const { scope, setScope } = useScopeStore();
  const canSeeAll = useAuthStore((state) => hasRole(state.user?.role, "admin"));
  return { scope: canSeeAll ? scope : "mine", setScope, canSeeAll };
}
