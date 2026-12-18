"use client";

import { useEffect, useState } from "react";
import apiClient from "@/lib/apiClient.js";
import useAdminStore from "@/features/admin/store.js";
import useUserManagement from "@/hooks/useUserManagement.js";
import useSuperAdminApiConfig from "./useSuperAdminApiConfig.js";

export default function useSuperAdminDashboard() {
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    modal,
    closeModal,
    fetchUsers,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
  } = useUserManagement();

  const apiConfig = useSuperAdminApiConfig();
  const { overview, getAdminOverview } = useAdminStore();
  const [healthStatus, setHealthStatus] = useState("checking");

  useEffect(() => {
    fetchUsers({ limit: 5 });
    getAdminOverview().catch(() => {});
    apiClient
      .get("/health")
      .then((res) => setHealthStatus(res.data?.status === "ok" ? "ok" : "degraded"))
      .catch(() => setHealthStatus("degraded"));
  }, [fetchUsers, getAdminOverview]);

  const { assessments, attempts } = overview || {
    assessments: { total: 0, executed: 0 },
    attempts: { total: 0, completed: 0, averageScore: 0 },
  };

  const configuredKeyCount = apiConfig.configuredCount || 0;
  const recentUsers = users.slice(0, 5);

  return {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    modal,
    closeModal,
    fetchUsers,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
    apiConfig,
    healthStatus,
    assessments,
    attempts,
    configuredKeyCount,
    recentUsers,
  };
}
