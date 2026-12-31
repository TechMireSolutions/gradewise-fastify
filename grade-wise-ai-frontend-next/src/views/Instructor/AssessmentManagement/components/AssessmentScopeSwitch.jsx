"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import useAssessmentScope from "@/features/assessments/scopeStore.js";

const SCOPES = [
  { value: "mine", label: "My exams" },
  { value: "all", label: "All instructors" },
];

/** Lets admins choose whose assessments to see. Shows nothing to instructors. */
export default function AssessmentScopeSwitch({ className }) {
  const { scope, setScope, canSeeAll } = useAssessmentScope();
  if (!canSeeAll) return null;
  return (
    <div role="group" aria-label="Whose exams to show" className={cn("flex gap-2", className)}>
      {SCOPES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={scope === value}
          onClick={() => setScope(value)}
          className={cn(
            "min-h-11 cursor-pointer rounded-xl border px-4 text-sm font-semibold transition",
            focusRing,
            scope === value
              ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
              : "border-border text-muted-foreground hover:bg-input hover:text-foreground"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
