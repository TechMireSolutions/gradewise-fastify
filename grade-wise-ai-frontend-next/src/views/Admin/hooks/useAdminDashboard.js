"use client";

import { useEffect, useState } from "react";
import { fetchHealthAPI } from "@/features/admin/api.js";
import { useSiteAnalytics } from "@/hooks/useAnalytics.js";
import { useAllInstitutes } from "@/hooks/useInstitutes.js";
import useUserManagement from "@/hooks/useUserManagement.js";
import { getHealthStatus } from "../constants/systemServices.js";
import useAdminApiConfig from "./useAdminApiConfig.js";

export default function useAdminDashboard() {
  const management = useUserManagement({ pageSize: 5 });
  const { fetchUsers } = management;
  const { institutes } = useAllInstitutes();
  const { data: results } = useSiteAnalytics();
  const apiConfig = useAdminApiConfig();
  const [healthStatus, setHealthStatus] = useState("checking");

  useEffect(() => {
    fetchUsers();
    fetchHealthAPI()
      .then((res) => setHealthStatus(getHealthStatus(res.data)))
      .catch(() => setHealthStatus("unreachable"));
  }, [fetchUsers]);

  return { management, apiConfig, healthStatus, results, instituteCount: institutes?.length };
}
