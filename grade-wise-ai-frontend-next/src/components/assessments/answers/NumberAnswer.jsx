import { useId, useState } from "react";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";
import { Input, Label } from "@/components/ui";
import { readNumber } from "@/utils/readNumber.js";
import { getExamTranslation } from "@/utils/translations.js";
import FormulaText from "../FormulaText.jsx";

/** One number, with its unit beside it. */
export default function NumberAnswer({ question, value, onChange, language }) {
  const id = useId();
  const [isTyping, setIsTyping] = useState(false);
  const t = (key) => getExamTranslation(language, key);
  const unit = Array.isArray(question.options) ? String(question.options[0] ?? "").trim() : "";
  // A half-typed number such as "1.6e-" is no mistake yet.
  const isUnreadable = !isTyping && value.trim() !== "" && readNumber(value) === null;

  return (
    <div className="mx-auto max-w-md">
      <Label htmlFor={id}>{t("yourAnswer")}</Label>
      {/* Numbers and units are written from left to right in every exam language. */}
      <div dir="ltr" className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <Input
            id={id}
            type="text"
            hasIcon={false}
            autoComplete="off"
            maxLength={60}
            className="text-lg tabular-nums"
            value={value}
            aria-describedby={`${unit ? `${id}-unit ` : ""}${id}-hint`}
            onFocus={() => setIsTyping(true)}
            onBlur={() => setIsTyping(false)}
            onChange={(event) => onChange(event.target.value.trim() ? event.target.value : "")}
          />
        </div>
        {unit && (
          <span id={`${id}-unit`} dir="auto" className="max-w-[50%] shrink-0 break-words text-lg font-semibold text-foreground">
            <FormulaText text={unit} />
          </span>
        )}
      </div>
      <p
        id={`${id}-hint`}
        role="status"
        className={cn("mt-2 text-sm text-pretty", isUnreadable ? cn("rounded-lg border px-3 py-2", statusTone.warning) : "text-muted-foreground")}
      >
        {t(isUnreadable ? "notANumber" : "numberHint")}
      </p>
    </div>
  );
}
