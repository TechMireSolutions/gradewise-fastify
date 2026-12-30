import { create } from "zustand";
import {
  fetchAdminOverviewAPI,
  fetchAdminUsersAPI,
  changeUserRoleAPI,
  deleteAdminUserAPI,
  createAdminUserAPI,
} from "./api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const initialOverview = {
  users: {
    total: 0,
    admins: 0,
    instructors: 0,
    students: 0,
    verified: 0,
    unverified: 0,
  },
  assessments: {
    total: 0,
    executed: 0,
  },
  attempts: {
    total: 0,
    completed: 0,
    averageScore: 0,
  },
};

const useAdminStore = create((set, get) => {
  /** Runs a change to the user list, then refreshes the overview counts in the background. */
  const changeUsers = async (fallbackMessage, work) => {
    try {
      const data = await work();
      get().getAdminOverview().catch(() => {});
      return data;
    } catch (err) {
      throw new Error(getErrorMessage(err, fallbackMessage));
    }
  };

  return {
    overview: initialOverview,
    users: [],
    totalUsers: 0,
    page: 1,
    limit: 50,
    loading: false,
    error: null,

    getAdminOverview: async () => {
      try {
        set({ error: null });
        const res = await fetchAdminOverviewAPI();
        const overviewData = res.data?.data || res.data || initialOverview;
        set({ overview: overviewData });
        return overviewData;
      } catch (err) {
        const msg = getErrorMessage(err, "Failed to fetch admin overview");
        set({ error: msg });
        throw err;
      }
    },

    getAdminUsers: async (params = {}) => {
      try {
        set({ loading: true, error: null });
        const res = await fetchAdminUsersAPI(params);
        const data = res.data || {};
        const userList = Array.isArray(data.users) ? data.users : [];
        const total = typeof data.total === "number" ? data.total : userList.length;

        set({
          users: userList,
          totalUsers: total,
          page: params.page || 1,
          limit: params.limit || 50,
          loading: false,
        });
        return data;
      } catch (err) {
        const msg = getErrorMessage(err, "Failed to fetch admin users");
        set({ error: msg, loading: false });
        throw err;
      }
    },

    changeUserRole: (userId, newRole) =>
      changeUsers("Failed to change user role", async () => {
        const { data } = await changeUserRoleAPI(userId, newRole);
        set((state) => ({
          users: state.users.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
        }));
        return data;
      }),

    deleteUser: (userId) =>
      changeUsers("Failed to delete user", async () => {
        const { data } = await deleteAdminUserAPI(userId);
        set((state) => ({
          users: state.users.filter((u) => u.id !== userId),
          totalUsers: Math.max(0, state.totalUsers - 1),
        }));
        return data;
      }),

    createAdminUser: (payload) =>
      changeUsers("Failed to create user", async () => {
        const { data } = await createAdminUserAPI(payload);
        const newUser = data?.user || data?.data;
        if (newUser) {
          set((state) => ({
            users: [newUser, ...state.users],
            totalUsers: state.totalUsers + 1,
          }));
        }
        return data;
      }),
  };
});

export default useAdminStore;
