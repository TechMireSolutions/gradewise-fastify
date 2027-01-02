import { useId } from "react";
import { cn } from "@/lib/cn.js";
import { choice, choiceOff, choiceOn, examText } from "@/lib/ui.js";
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
    <div role="group" aria-labelledby={hintId} className="space-y-2.5">
      <p id={hintId} className="text-sm font-medium text-muted-foreground">
        {getExamTranslation(language, "chooseAll")}
      </p>
        {options.map(([key, text]) => (
          <label
            key={key}
            className={cn(
              choice,
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
              isChosen(text) ? choiceOn : choiceOff
            )}
          >
            <input
              type="checkbox"
              checked={isChosen(text)}
              onChange={() => toggle(text)}
              className="size-5 shrink-0 cursor-pointer accent-primary"
            />
            <span className={cn("min-w-0 break-words", examText)}>
              <span className="me-1.5 font-semibold">{key}.</span>
              <FormulaText text={toDisplayText(text)} />
            </span>
          </label>
        ))}
    </div>
  );
}
