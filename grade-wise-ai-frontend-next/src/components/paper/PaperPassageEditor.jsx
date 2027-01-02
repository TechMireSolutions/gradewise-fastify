import { FormFieldError } from "@/components/ui";
import { PASSAGE_LIMITS } from "@/config/passages.js";
import { cn } from "@/lib/cn.js";
import { examInputSmall, examText, focusRing } from "@/lib/ui.js";
import { detectLanguage } from "@/utils/translations.js";

const FIELD = "w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-base text-foreground focus:border-primary focus:outline-hidden sm:text-sm";

/** The title and text of one passage, above the questions about it. */
export default function PaperPassageEditor({ passage, number, onChange, error, t }) {
  const id = `paper-passage-${number}`;
  const isTooLong = passage.text.length > PASSAGE_LIMITS.MAX_TEXT;
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${id}-title`} className="mb-1.5 block text-xs font-medium text-muted-foreground">{t("passageTitle")}</label>
        <input
          id={`${id}-title`}
          type="text"
          dir="auto"
          lang={detectLanguage(passage.title)}
          maxLength={PASSAGE_LIMITS.MAX_TITLE}
          value={passage.title}
          onChange={(event) => onChange({ title: event.target.value })}
          className={cn(FIELD, "min-h-11", focusRing, examInputSmall)}
        />
      </div>
      <div>
        <label htmlFor={`${id}-text`} className="mb-1.5 block text-xs font-medium text-muted-foreground">{t("passageText")}</label>
        <textarea
          id={`${id}-text`}
          dir="auto"
          lang={detectLanguage(passage.text)}
          rows={6}
          value={passage.text}
          aria-invalid={Boolean(error) || isTooLong || undefined}
          aria-describedby={error || isTooLong ? `${id}-error` : undefined}
          onChange={(event) => onChange({ text: event.target.value })}
          className={cn(FIELD, "max-h-[24rem] min-h-36 resize-y [field-sizing:content]", focusRing, examText)}
        />
        <FormFieldError
          id={`${id}-error`}
          message={error ?? (isTooLong ? t("passageTooLong").replace("{limit}", PASSAGE_LIMITS.MAX_TEXT.toLocaleString("en")) : null)}
        />
      </div>
    </div>
  );
}
