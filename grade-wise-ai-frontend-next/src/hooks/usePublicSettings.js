"use client";

import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_PUBLIC_SETTINGS, loadPublicSettings } from "@/lib/publicSettings.js";

/** The settings the server drew the page with, so that the site name does not change before the eyes. */
export const PublicSettingsContext = createContext(DEFAULT_PUBLIC_SETTINGS);

/** With `isReady`, for what must not start from a default that is about to change. */
export function usePublicSettingsQuery() {
  const drawnWith = useContext(PublicSettingsContext);
  const { data, isPlaceholderData } = useQuery({
    queryKey: ["public-settings"],
    queryFn: loadPublicSettings,
    placeholderData: drawnWith,
    staleTime: Infinity,
  });
  return { settings: data, isReady: !isPlaceholderData };
}

/** The site name, contact details, times and exam defaults of the dashboard. */
export default function usePublicSettings() {
  return usePublicSettingsQuery().settings;
}
