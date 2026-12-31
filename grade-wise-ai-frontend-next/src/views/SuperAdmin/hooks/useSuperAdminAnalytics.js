"use client";

import { useCallback, useEffect, useState } from "react";
import useAdminStore from "@/features/admin/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

export default function useSuperAdminAnalytics() {
  const { overview, getAdminOverview } = useAdminStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await getAdminOverview();
    } catch (err) {
      setError(getErrorMessage(err, "Analytics could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [getAdminOverview]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!overview) return { overview, error, refreshing: loading, handleRefresh: loadData };

  const { users, assessments, attempts } = overview;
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
    error,
    refreshing: loading,
    handleRefresh: loadData,
    users,
    assessments,
    attempts,
    superAdminCount,
    executionRate,
    completionRate,
    verificationRate,
  };
}
