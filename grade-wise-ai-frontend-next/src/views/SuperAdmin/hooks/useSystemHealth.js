"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchHealthAPI } from "@/features/admin/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

export default function useSystemHealth() {
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetchHealthAPI();
      setHealthData(res.data);
    } catch (err) {
      setHealthData({
        timestamp: new Date().toISOString(),
        error: getErrorMessage(err, "The server did not answer the health check."),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  // Check again every 30 seconds while turned on
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchHealth();
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchHealth]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchHealth();
  };

  const toggleAutoRefresh = () => setAutoRefresh((v) => !v);
  const openDiagnosticsModal = () => setShowDiagnosticsModal(true);
  const closeDiagnosticsModal = () => setShowDiagnosticsModal(false);

  return {
    healthData,
    loading,
    refreshing,
    autoRefresh,
    toggleAutoRefresh,
    handleRefresh,
    showDiagnosticsModal,
    openDiagnosticsModal,
    closeDiagnosticsModal,
  };
}
