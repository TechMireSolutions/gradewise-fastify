"use client";

import { cn } from "@/lib/cn.js";
import { choice, choiceOff, choiceOn, examText, focusRing } from "@/lib/ui.js";
import ChoiceMark from "@/components/assessments/ChoiceMark.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";

export default function MultipleChoiceRenderer({ question, onAnswer }) {
  const options = normalizeQuestionOptionEntries(question?.options, {
    coerceToString: true,
  });

  return (
    <div className="space-y-2.5">
      {options.map(([key, opt]) => {
        const isSelected = question.answer === opt || question.answer === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onAnswer(question.id, opt)}
            className={cn(choice, isSelected ? choiceOn : choiceOff, focusRing)}
            aria-pressed={isSelected}
          >
            <ChoiceMark isOn={isSelected} />
            <span className={cn("min-w-0 break-words", examText)}>
              <span className="me-1.5 font-semibold">{key}.</span>
              <FormulaText text={opt} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
