import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { detectLanguage } from "@/utils/translations.js";
import PassageText from "./PassageText.jsx";

/** A passage above the answers about it, closed until someone wants to read it. */
export default function PassageDetails({ passage, lang, className }) {
  if (!passage) return null;
  return (
    <details className={cn("rounded-lg border border-border bg-card", className)}>
      <summary className={cn("flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-4 py-2 text-sm font-medium text-foreground", focusRing)}>
        Read the passage{passage.title && <>: <bdi lang={detectLanguage(passage.title) ?? lang} className="min-w-0 break-words">{passage.title}</bdi></>}
      </summary>
      <PassageText text={passage.text} lang={lang} className="px-4 pb-4 pt-1" />
    </details>
  );
}
