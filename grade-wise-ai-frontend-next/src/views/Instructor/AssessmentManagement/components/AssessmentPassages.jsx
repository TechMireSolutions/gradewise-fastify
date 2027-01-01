import { findPassageSource } from "@/config/passages.js";
import { cn } from "@/lib/cn.js";
import { card, examText, focusRing } from "@/lib/ui.js";
import { detectUrdu } from "@/utils/translations.js";
import { namePassage } from "../utils/passages.js";

/** The length and pages of a text that the app gets itself, in a few words. */
function describe({ source, length, page_from: from, page_to: to }) {
  const pages = from || to ? `PDF pages ${from ?? 1}–${to ?? "last"}` : null;
  return [findPassageSource(source).shortLabel, source !== "pasted" && `about ${length} words`, pages].filter(Boolean).join(" · ");
}

/** The passages of an assessment, as its teacher set them. */
export default function AssessmentPassages({ passages = [] }) {
  if (passages.length === 0) return null;
  return (
    <section aria-labelledby="passages-heading" className="space-y-4">
      <h2 id="passages-heading" className="text-lg font-semibold text-foreground">Passages</h2>
      <ul className="space-y-3">
        {passages.map((passage, index) => (
          <li key={index} className={cn(card, "space-y-2 p-4 sm:p-5")}>
            <p dir="auto" lang={detectUrdu(passage.title)} className="break-words font-semibold text-foreground">{namePassage(passage, index)}</p>
            <p className="text-sm text-muted-foreground">{describe(passage)}</p>
            {passage.instructions && (
              <p dir="auto" className="whitespace-pre-wrap break-words text-sm text-secondary-foreground">{passage.instructions}</p>
            )}
            {passage.text && (
              <details>
                <summary className={cn("flex min-h-11 w-fit cursor-pointer items-center rounded text-sm font-medium text-primary", focusRing)}>Show the text</summary>
                <p dir="auto" lang={detectUrdu(passage.text)} className={cn("mt-2 max-w-prose whitespace-pre-wrap break-words text-foreground", examText)}>
                  {passage.text}
                </p>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
