import { cn } from "@/lib/cn.js";
import { card, examText, statusTone } from "@/lib/ui.js";
import { detectLanguage } from "@/utils/translations.js";
import PassageText from "./PassageText.jsx";

/** A passage before the sample questions about it. Without a text, its questions could not be written either. */
export default function PreviewPassage({ passage, number, selectedLanguage }) {
  if (!passage?.text) {
    return (
      <p className={cn("rounded-xl border border-dashed px-4 py-5 text-sm font-medium sm:px-6", statusTone.warning)}>
        There is no text for passage {number}, so its questions could not be written.
      </p>
    );
  }
  const lang = selectedLanguage === "all" ? undefined : selectedLanguage;
  return (
    <section aria-label={`Passage ${number}`} className={cn(card, "space-y-3 p-4 sm:p-6")}>
      <p className="text-sm text-muted-foreground">Passage {number}</p>
      {passage.title && (
        <h3 dir="auto" lang={detectLanguage(passage.title) ?? lang} className={cn("break-words text-lg font-semibold text-foreground", examText)}>
          {passage.title}
        </h3>
      )}
      <PassageText text={passage.text} lang={lang} />
    </section>
  );
}
