"use client";

import { cn } from "@/lib/cn.js";
import { examInput } from "@/lib/ui.js";
import { toDisplayText } from "@/utils/displayText.js";
import { FormulaRun } from "./FormulaText.jsx";

const FIELD =
  "mx-1.5 inline-block max-w-full min-h-11 border-0 border-b-2 border-primary/60 bg-transparent px-2 py-1.5 text-center font-semibold text-primary placeholder:text-muted-foreground/75 focus:border-primary focus:outline-hidden align-baseline transition";

/**
 * Question text with a text box in place of each blank, or a list when there are `words` to choose from.
 * `runs` comes from `splitBlankRuns`.
 */
export default function InlineBlanks({ runs, values, words = [], label, onChange, inputClassName }) {
  return runs.map((run, runIdx) => (
    <FormulaRun key={runIdx} isFormula={run.isFormula}>
      {run.parts.map((part, partIdx) => {
        if (partIdx % 2 === 0) {
          return (
            <span key={partIdx} className="whitespace-pre-line">
              {part}
            </span>
          );
        }

        const value = values[part] ?? "";
        if (words.length > 0) {
          return (
            <select
              key={partIdx}
              value={value}
              onChange={(e) => onChange(part, e.target.value)}
              aria-label={`${label} ${part + 1}`}
              className={cn(FIELD, "min-w-[8ch] cursor-pointer", examInput, inputClassName)}
            >
              <option value="">________</option>
              {words.map((word) => (
                <option key={word} value={word}>
                  {toDisplayText(word)}
                </option>
              ))}
            </select>
          );
        }
        return (
          <input
            key={partIdx}
            type="text"
            autoComplete="off"
            value={value}
            onChange={(e) => onChange(part, e.target.value)}
            placeholder="________________"
            aria-label={`${label} ${part + 1}`}
            style={{ width: `${Math.max(16, Math.min(30, value.length + 4))}ch` }}
            className={cn(FIELD, examInput, inputClassName)}
          />
        );
      })}
    </FormulaRun>
  ));
}
