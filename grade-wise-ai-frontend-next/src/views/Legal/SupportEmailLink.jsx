"use client";

import usePublicSettings from "@/hooks/usePublicSettings.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

export default function SupportEmailLink() {
  const { supportEmail } = usePublicSettings().contact;
  return (
    <a href={`mailto:${supportEmail}`} className={cn("rounded font-medium text-primary underline", focusRing)}>
      {supportEmail}
    </a>
  );
}
