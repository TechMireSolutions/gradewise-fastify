import { useEffect } from "react";
import useAuthStore from "@/features/auth/store.js";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";

export default function useStudentDashboard() {
  const { user } = useAuthStore();
  const { assessments, stats, hasLoaded, loading, fetchStudentDashboardData } =
    useStudentAnalyticsStore();

  useEffect(() => {
    fetchStudentDashboardData().catch((err) => console.error("Dashboard error:", err));
  }, [fetchStudentDashboardData]);

  return { user, assessments, stats, loading: loading && !hasLoaded };
}
