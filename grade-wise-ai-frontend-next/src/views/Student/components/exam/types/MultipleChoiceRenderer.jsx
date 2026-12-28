"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

function normalizeOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!parsed) return [];
  if (Array.isArray(parsed)) {
    return parsed.map((opt, i) => [String.fromCharCode(65 + i), String(opt ?? "")]);
  }
  if (typeof parsed === "object") {
    return Object.entries(parsed).map(([key, val], i) => [
      /^\d+$/.test(key) ? String.fromCharCode(65 + i) : key,
      String(val ?? ""),
    ]);
  }
  return [];
}

export default function MultipleChoiceRenderer({ question, onAnswer }) {
  const options = normalizeOptions(question?.options);

  const optionBase =
    "rounded-xl border p-4 text-start text-sm font-medium transition duration-200 active:scale-[0.98] w-full cursor-pointer";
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
            <span className="font-bold inline-block me-2 text-indigo-500 dark:text-indigo-400">
              {key}.
            </span>
            <span>{opt}</span>
          </button>
        );
      })}
    </div>
  );
}
