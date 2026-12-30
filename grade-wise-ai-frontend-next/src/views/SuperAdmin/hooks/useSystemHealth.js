"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchHealthAPI } from "@/features/admin/api.js";

export default function useSystemHealth() {
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState(false);
  const [autoProbe, setAutoProbe] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetchHealthAPI();
      setHealthData(res.data);
    } catch (err) {
      setHealthData({
        status: "degraded",
        timestamp: new Date().toISOString(),
        version: "2.1.0",
        checks: {
          database: false,
          redis: "disabled",
          encryption: "missing",
          asyncJobs: "disabled",
        },
        error: err.message || "Failed to reach health endpoint",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  // Periodic Auto-Probe (30s)
  useEffect(() => {
    if (!autoProbe) return;
    const interval = setInterval(() => {
      fetchHealth();
    }, 30000);
    return () => clearInterval(interval);
  }, [autoProbe, fetchHealth]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchHealth();
  };

  const toggleAutoProbe = () => setAutoProbe((v) => !v);
  const openDiagnosticsModal = () => setShowDiagnosticsModal(true);
  const closeDiagnosticsModal = () => setShowDiagnosticsModal(false);

  return {
    healthData,
    loading,
    refreshing,
    autoProbe,
    toggleAutoProbe,
    handleRefresh,
    showDiagnosticsModal,
    openDiagnosticsModal,
    closeDiagnosticsModal,
  };
}
