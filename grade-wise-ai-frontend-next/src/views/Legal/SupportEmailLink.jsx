import { SUPPORT_EMAIL } from "@/config/contact.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

export default function SupportEmailLink() {
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className={cn("rounded font-medium text-indigo-700 underline dark:text-indigo-400", focusRing)}>
      {SUPPORT_EMAIL}
    </a>
  );
}
