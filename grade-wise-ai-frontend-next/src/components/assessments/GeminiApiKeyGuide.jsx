import { FaExternalLinkAlt } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { GEMINI_API_KEY_URL } from "@/utils/gradingProviders.js";
import { getExamTranslation } from "@/utils/translations.js";

export default function GeminiApiKeyGuide({ language = "en", className = "" }) {
  return (
    <details className={cn("rounded-xl border border-border bg-input p-3 text-start", className)}>
      <summary className={cn("flex min-h-11 cursor-pointer items-center rounded-lg text-xs font-semibold text-foreground", focusRing)}>
        {getExamTranslation(language, "keyGuideTitle")}
      </summary>

      <a
        href={GEMINI_API_KEY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-xs font-semibold text-indigo-700 underline underline-offset-2 dark:text-indigo-400",
          focusRing
        )}
      >
        {getExamTranslation(language, "keyGuideLink")}
        <FaExternalLinkAlt className="h-2.5 w-2.5" aria-hidden="true" />
      </a>

      <ol className="mt-1 list-decimal space-y-2 ps-5 text-xs text-secondary-foreground">
        {getExamTranslation(language, "keyGuideSteps").map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <p className="mt-2 text-xs text-muted-foreground text-pretty">{getExamTranslation(language, "keyGuideNote")}</p>
    </details>
  );
}
