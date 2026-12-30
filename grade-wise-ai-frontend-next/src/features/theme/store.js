import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { THEME_STORAGE_KEY } from "@/config/storageKeys.js";
import { resolveTheme } from "./resolveTheme.js";

const useThemeStore = create(
  persist(
    (set, get) => ({
      theme: "system",

      toggleTheme: () => {
        set({ theme: resolveTheme(get().theme) === "dark" ? "light" : "dark" });
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ theme: state.theme }),
    }
  )
);

export default useThemeStore;
