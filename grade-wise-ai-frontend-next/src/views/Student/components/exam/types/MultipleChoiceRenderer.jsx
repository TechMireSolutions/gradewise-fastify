"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";

export default function MultipleChoiceRenderer({ question, onAnswer }) {
  const options = normalizeQuestionOptionEntries(question?.options, {
    coerceToString: true,
  });

  const optionBase =
    "min-h-11 rounded-xl border p-4 text-start text-sm font-medium transition duration-200 active:scale-[0.98] motion-reduce:active:scale-100 w-full cursor-pointer";
  const optionIdle =
    "border-border bg-input text-secondary-foreground hover:border-accent/40 hover:bg-surface-elevated";
  const optionSelected =
    "border-indigo-500/50 bg-indigo-500/15 text-indigo-800 shadow-lg shadow-indigo-500/10 dark:text-indigo-300 font-bold";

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
            <span className="font-bold inline-block me-2 text-indigo-700 dark:text-indigo-400">
              {key}.
            </span>
            <span><FormulaText text={opt} /></span>
          </button>
        );
      })}
    </div>
  );
}
