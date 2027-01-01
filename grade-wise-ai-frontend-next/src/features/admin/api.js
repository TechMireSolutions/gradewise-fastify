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

// Saving and testing wait for Gmail, which may take longer than other requests.
const MAIL_TIMEOUT = { timeout: 45_000 };

export const fetchEmailAccountAPI = () => apiClient.get("/config/email");

/** `account`: `{ address, appPassword }`. It is saved only when Gmail accepts it. */
export const saveEmailAccountAPI = (account) => apiClient.put("/config/email", account, MAIL_TIMEOUT);

export const removeEmailAccountAPI = () => apiClient.delete("/config/email");

export const sendTestEmailAPI = () => apiClient.post("/config/email/test", undefined, MAIL_TIMEOUT);

export const fetchSiteSettingsAPI = () => apiClient.get("/config/settings");

/** `group`: "limits", "contact", "recaptcha" or "google". Keys are saved only when they work. */
export const saveSiteSettingsAPI = (group, values) => apiClient.put(`/config/settings/${group}`, values);

/** Removes what was saved, so that the server's own values count again. */
export const resetSiteSettingsAPI = (group) => apiClient.delete(`/config/settings/${group}`);

export const fetchHealthAPI = () => apiClient.get("/health");
