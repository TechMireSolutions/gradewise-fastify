"use client";

import { useEffect } from "react";
import { THEME_STORAGE_KEY } from "@/config/storageKeys.js";
import useThemeStore from "@/features/theme/store.js";
import { resolveTheme } from "@/features/theme/resolveTheme.js";

function applyTheme(resolved) {
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.style.colorScheme = resolved;
}

export default function ThemeProvider({ children }) {
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    applyTheme(resolveTheme(theme));
  }, [theme]);

  useEffect(() => {
    if (theme !== "system") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(resolveTheme("system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  return children;
}

export function ThemeScript() {
  // Runs before React loads, so it repeats resolveTheme/applyTheme in plain JavaScript.
  const script = `(function(){var m='system';try{var s=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}'));m=(s&&s.state&&s.state.theme)||'system';}catch(e){}var dark=m==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:m==='dark';var d=document.documentElement;d.classList.toggle('dark',dark);d.style.colorScheme=dark?'dark':'light';})();`;

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
