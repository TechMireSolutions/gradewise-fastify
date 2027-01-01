import { useId } from "react";
import { cn } from "@/lib/cn.js";
import { examTextSmall } from "@/lib/ui.js";
import { parseTextList } from "@/config/questionTypes/answerLists.js";
import { toDisplayText } from "@/utils/displayText.js";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";
import { getExamTranslation } from "@/utils/translations.js";
import FormulaText from "../FormulaText.jsx";

/** Choices of which several can be right. */
export default function ChoiceChecklist({ question, value, onChange, language }) {
  const hintId = useId();
  const options = normalizeQuestionOptionEntries(question.options, { coerceToString: true });
  const chosen = new Set(parseTextList(value));
  const isChosen = (option) => chosen.has(option.trim());

  const toggle = (option) => {
    const next = options.map(([, text]) => text).filter((text) => (text === option ? !isChosen(text) : isChosen(text)));
    onChange(next.length > 0 ? JSON.stringify(next) : "");
  };

  return (
    <div role="group" aria-labelledby={hintId} className="space-y-3">
      <p id={hintId} className="text-sm font-medium text-muted-foreground">
        {getExamTranslation(language, "chooseAll")}
      </p>
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @sm:gap-4">
        {options.map(([key, text]) => (
          <label
            key={key}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-4 text-start text-sm font-medium transition-colors",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
              isChosen(text)
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-border bg-input text-secondary-foreground hover:border-primary/40 hover:bg-surface-elevated"
            )}
          >
            <input
              type="checkbox"
              checked={isChosen(text)}
              onChange={() => toggle(text)}
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
            />
            <span className={cn("min-w-0 break-words", examTextSmall)}>
              <span className="me-1.5 font-semibold text-primary">{key}.</span>
              <FormulaText text={toDisplayText(text)} />
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
