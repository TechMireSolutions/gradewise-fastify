import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { AUTH_STORAGE_KEY } from "@/config/storageKeys.js";
import { removeRememberedAccount } from "./rememberedAccounts.js";
import {
  loginApi,
  signupApi,
  verifyEmailApi,
  forgotPasswordApi,
  changePasswordApi,
  registerStudentApi,
  logoutApi,
  meApi,
} from "./api.js";

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,

      fetchMe: async () => {
        const response = await meApi();
        set({ user: response.data.user });
        return response.data.user;
      },

      /** Returns `{ resetId }` instead of the user when a temporary password must be replaced first. */
      login: async (credentials) => {
        const response = await loginApi(credentials);
        if (response.data.passwordSetupRequired) return { resetId: response.data.resetId };
        set({ user: response.data.user });
        return response.data.user;
      },

      signup: async (data) => {
        const response = await signupApi(data);
        if (response.data.user) {
          set({ user: response.data.user });
        }
        return response.data;
      },

      registerStudent: async (studentData) => {
        const cleanedData = { ...studentData };
        delete cleanedData.role;
        const response = await registerStudentApi(cleanedData);
        return response.data;
      },

      verifyEmail: async (token) => (await verifyEmailApi(token)).data,

      forgotPassword: async (data) => (await forgotPasswordApi(data)).data,

      changePassword: async (payload) => (await changePasswordApi(payload)).data,

      logout: async () => {
        try {
          await logoutApi();
        } finally {
          // The server ends 1-click sign-in on logout, so drop its shortcut too.
          removeRememberedAccount(get().user?.email);
          set({ user: null });
        }
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user }),
    }
  )
);

export default useAuthStore;
