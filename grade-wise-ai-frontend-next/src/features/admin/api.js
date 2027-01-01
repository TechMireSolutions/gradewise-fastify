import apiClient from "@/lib/apiClient.js";

export const fetchAdminOverviewAPI = async () => {
  return apiClient.get("/admin/overview");
};

export const fetchAdminUsersAPI = async (params = {}) => {
  return apiClient.get("/admin/users", { params });
};

export const changeUserRoleAPI = async (userId, newRole) => {
  return apiClient.put(`/admin/users/${userId}/role`, { newRole });
};

/** `action`: "stop", "start" or "erase". */
export const changeAccountAPI = (userId, action) => apiClient.post(`/admin/users/${userId}/${action}`);

/** `proof`: the super admin's `password`, or the `idToken` of a new Google sign-in. */
export const handOverAPI = (userId, proof) => apiClient.post("/admin/hand-over", { userId, ...proof });

export const fetchActivityAPI = (params) => apiClient.get("/admin/activity", { params });

export const createAdminUserAPI = async (data) => {
  return apiClient.post("/admin/users", data);
};

export const fetchHealthAPI = () => apiClient.get("/health");
