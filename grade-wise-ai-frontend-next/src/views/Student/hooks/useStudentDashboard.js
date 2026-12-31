import { useEffect } from "react";
import useAuthStore from "@/features/auth/store.js";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";
import { countAssessments } from "@/utils/studentAssessments.js";

export default function useStudentDashboard() {
  const user = useAuthStore((state) => state.user);
  const { assessments, hasLoaded, loading, error, fetchAssessments } = useStudentAnalyticsStore();

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  return {
    user,
    assessments,
    stats: countAssessments(assessments),
    error: hasLoaded ? null : error,
    loading: !hasLoaded && !error,
    retrying: loading,
    retry: fetchAssessments,
  };
}
