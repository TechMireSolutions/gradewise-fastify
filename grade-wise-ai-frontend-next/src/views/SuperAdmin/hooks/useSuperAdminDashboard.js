"use client";

import { useEffect, useState } from "react";
import { fetchHealthAPI } from "@/features/admin/api.js";
import useAdminStore from "@/features/admin/store.js";
import useUserManagement from "@/hooks/useUserManagement.js";
import { getHealthStatus } from "../constants/systemServices.js";
import useSuperAdminApiConfig from "./useSuperAdminApiConfig.js";

export default function useSuperAdminDashboard() {
  const management = useUserManagement({ pageSize: 5 });
  const { users, fetchUsers } = management;

  const apiConfig = useSuperAdminApiConfig();
  const overview = useAdminStore((state) => state.overview);
  const [healthStatus, setHealthStatus] = useState("checking");

  useEffect(() => {
    fetchUsers();
    fetchHealthAPI()
      .then((res) => setHealthStatus(getHealthStatus(res.data)))
      .catch(() => setHealthStatus("unreachable"));
  }, [fetchUsers]);


  return {
    management,
    apiConfig,
    healthStatus,
    assessments: overview?.assessments,
    attempts: overview?.attempts,
    configuredKeyCount: apiConfig.providersWithKeys,
    recentUsers: users,
  };
}
