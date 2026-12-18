"use client";

import { useCallback, useEffect, useState } from "react";
import useAdminStore from "@/features/admin/store.js";

export default function useSuperAdminAnalytics() {
  const { overview, getAdminOverview } = useAdminStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      await getAdminOverview();
    } catch {
      // handled in store
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getAdminOverview]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const { users, assessments, attempts } = overview || {
    users: { total: 0, admins: 0, instructors: 0, students: 0, superAdmins: 0, verified: 0, unverified: 0 },
    assessments: { total: 0, executed: 0 },
    attempts: { total: 0, completed: 0, averageScore: 0 },
  };

  const superAdminCount = users.superAdmins ?? Math.max(0, users.total - (users.students + users.instructors + users.admins));

  const executionRate = assessments.total > 0
    ? Math.round((assessments.executed / assessments.total) * 100)
    : 0;

  const completionRate = attempts.total > 0
    ? Math.round((attempts.completed / attempts.total) * 100)
    : 0;

  const verificationRate = users.total > 0
    ? Math.round((users.verified / users.total) * 100)
    : 0;

  return {
    overview,
    loading,
    refreshing,
    handleRefresh,
    users,
    assessments,
    attempts,
    superAdminCount,
    executionRate,
    completionRate,
    verificationRate,
  };
}
