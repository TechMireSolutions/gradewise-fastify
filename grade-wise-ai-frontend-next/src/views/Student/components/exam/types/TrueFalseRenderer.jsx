"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";

export default function TrueFalseRenderer({ question, onAnswer }) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl mx-auto">
      {[true, false].map((val) => {
        const isSelected = question.answer === val;
        const label = getExamTranslation(language, val ? "trueVal" : "falseVal");
        return (
          <button
            key={val.toString()}
            type="button"
            onClick={() => onAnswer(question.id, val)}
            className={cn(
              "min-h-14 py-4 sm:py-6 text-lg sm:text-xl font-bold rounded-xl border transition text-center cursor-pointer",
              isSelected
                ? "bg-indigo-500/20 border-indigo-500 text-indigo-700 dark:text-indigo-300 shadow-md shadow-indigo-500/15"
                : "bg-input border-border text-foreground hover:bg-surface-elevated",
              focusRing
            )}
            aria-pressed={isSelected}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
