import { create } from "zustand";
import {
  fetchAdminOverviewAPI,
  fetchAdminUsersAPI,
  changeUserRoleAPI,
  changeAccountAPI,
  createAdminUserAPI,
} from "./api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const useAdminStore = create((set, get) => {
  /** Runs a change to the user list, then refreshes the overview counts in the background. */
  const changeUsers = async (fallbackMessage, work) => {
    try {
      const { data } = await work();
      get().getAdminOverview().catch(() => {});
      return data;
    } catch (err) {
      throw new Error(getErrorMessage(err, fallbackMessage));
    }
  };

  return {
    /** Platform-wide counts. Null until they load, so a failure never reads as zero. */
    overview: null,
    error: null,

    getAdminOverview: async () => {
      try {
        set({ error: null });
        const res = await fetchAdminOverviewAPI();
        const overviewData = res.data?.data ?? null;
        set({ overview: overviewData });
        return overviewData;
      } catch (err) {
        const msg = getErrorMessage(err, "Failed to fetch admin overview");
        set({ error: msg });
        throw err;
      }
    },

    getAdminUsers: async (params = {}) => (await fetchAdminUsersAPI(params)).data ?? {},

    changeUserRole: (userId, newRole) =>
      changeUsers("Failed to change user role", () => changeUserRoleAPI(userId, newRole)),

    changeAccount: (userId, action) =>
      changeUsers("The account could not be changed.", () => changeAccountAPI(userId, action)),

    createAdminUser: (payload) => changeUsers("Failed to create user", () => createAdminUserAPI(payload)),
  };
});

export default useAdminStore;
