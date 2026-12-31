"use client";

import { cn } from "@/lib/cn.js";
import { examTextSmall, focusRing } from "@/lib/ui.js";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";

export default function MultipleChoiceRenderer({ question, onAnswer }) {
  const options = normalizeQuestionOptionEntries(question?.options, {
    coerceToString: true,
  });

  const optionBase =
    "min-h-11 rounded-lg border p-4 text-start text-sm font-medium transition duration-200 active:scale-[0.98] motion-reduce:active:scale-100 w-full cursor-pointer";
  const optionIdle =
    "border-border bg-input text-secondary-foreground hover:border-primary/40 hover:bg-surface-elevated";
  const optionSelected =
    "border-primary/50 bg-primary/10 text-primary font-semibold";

  return (
    <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4">
      {options.map(([key, opt]) => {
        const isSelected = question.answer === opt || question.answer === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onAnswer(question.id, opt)}
            className={cn(optionBase, isSelected ? optionSelected : optionIdle, focusRing)}
            aria-pressed={isSelected}
          >
            <span className="font-semibold inline-block me-2 text-primary">
              {key}.
            </span>
            <span className={examTextSmall}><FormulaText text={opt} /></span>
          </button>
        );
      })}
    </div>
  );
}
