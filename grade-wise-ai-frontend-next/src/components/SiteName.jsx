"use client";

import usePublicSettings from "@/hooks/usePublicSettings.js";

/** The name of the site, which the super admin can change. Never write it out in a text. */
export default function SiteName() {
  return usePublicSettings().contact.siteName;
}
