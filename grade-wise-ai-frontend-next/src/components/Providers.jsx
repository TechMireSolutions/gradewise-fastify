"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import ThemeProvider from "./theme/ThemeProvider.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import { PublicSettingsContext } from "@/hooks/usePublicSettings.js";
import AutoLogout from "./auth/AutoLogout.jsx";

/** `settings`: what the server drew the page with. */
export default function Providers({ settings, children }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <PublicSettingsContext value={settings}>
        <ThemeProvider>
          <ErrorBoundary>{children}</ErrorBoundary>
        </ThemeProvider>
        <AutoLogout />
      </PublicSettingsContext>
    </QueryClientProvider>
  );
}
