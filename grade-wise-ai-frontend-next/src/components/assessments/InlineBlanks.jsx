"use client";

import { cn } from "@/lib/cn.js";
import { FormulaRun } from "./FormulaText.jsx";

/** Question text with a text box in place of each blank. `runs` comes from `splitBlankRuns`. */
export default function InlineBlanks({ runs, values, label, onChange, inputClassName }) {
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
            className={cn(
              "mx-1.5 inline-block max-w-full min-h-11 border-0 border-b-2 border-indigo-600/80 dark:border-indigo-400/80 bg-transparent px-2 py-1.5 text-center font-semibold text-indigo-700 dark:text-indigo-300 placeholder:text-muted-foreground/75 placeholder:tracking-widest focus:border-indigo-600 dark:focus:border-indigo-300 focus:outline-none align-baseline transition",
              inputClassName
            )}
          />
        );
      })}
    </FormulaRun>
  ));
}
