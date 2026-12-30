"use client";

import { useEffect, useState } from "react";
import { fetchHealthAPI } from "@/features/admin/api.js";
import useAdminStore from "@/features/admin/store.js";
import useUserManagement from "@/hooks/useUserManagement.js";
import useSuperAdminApiConfig from "./useSuperAdminApiConfig.js";

export default function useSuperAdminDashboard() {
  const management = useUserManagement();
  const { users, fetchUsers } = management;

  const apiConfig = useSuperAdminApiConfig();
  const { overview, getAdminOverview } = useAdminStore();
  const [healthStatus, setHealthStatus] = useState("checking");

  useEffect(() => {
    fetchUsers({ limit: 5 });
    getAdminOverview().catch(() => {});
    fetchHealthAPI()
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
    management,
    apiConfig,
    healthStatus,
    assessments,
    attempts,
    configuredKeyCount,
    recentUsers,
  };
}
