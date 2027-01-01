import { useId } from "react";
import { cn } from "@/lib/cn.js";
import { examTextSmall, statusTone } from "@/lib/ui.js";
import { Label, Textarea } from "@/components/ui";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { countWords } from "@/utils/countWords.js";
import { getQuestionType } from "@/utils/questionTypes.js";
import { getExamTranslation } from "@/utils/translations.js";

/** Several paragraphs, with the number of words. Writing more than is marked stays possible. */
export default function LongAnswer({ question, value, onChange, language }) {
  const id = useId();
  const t = (key) => getExamTranslation(language, key);
  const limit = findQuestionType(getQuestionType(question)).getWordLimit(question);
  const count = countWords(value);
  const isOver = count > limit;

  return (
    <div>
      <Label htmlFor={id}>{t("yourAnswer")}</Label>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("placeholder")}
        rows={12}
        aria-describedby={`${id}-count ${id}-over`}
        className={cn("w-full [field-sizing:content] min-h-[16rem] max-h-[36rem] leading-relaxed", examTextSmall)}
      />
      <p id={`${id}-count`} className={cn("mt-2 text-sm tabular-nums", isOver ? "font-semibold text-foreground" : "text-muted-foreground")}>
        {t("wordCount").replace("{count}", count).replace("{limit}", limit)}
      </p>
      {/* Always here, so that screen readers say it once, when the limit is passed. */}
      <p
        id={`${id}-over`}
        role="status"
        className={cn(isOver && cn("mt-2 rounded-lg border px-3 py-2 text-sm text-pretty", statusTone.warning))}
      >
        {isOver && t("overWordLimit").replace("{limit}", limit)}
      </p>
    </div>
  );
}
