"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import useAssessmentScope from "@/features/assessments/scopeStore.js";

/** Lets site admins and managers of an institute choose whose assessments to see. Shows nothing to others. */
export default function AssessmentScopeSwitch({ className }) {
  const { scope, setScope, options } = useAssessmentScope();
  if (options.length < 2) return null;
  return (
    <div role="group" aria-label="Whose exams to show" className={cn("flex flex-wrap gap-2", className)}>
      {options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={scope === value}
          onClick={() => setScope(value)}
          className={cn(
            "min-h-11 max-w-full cursor-pointer truncate rounded-lg border px-4 text-sm font-medium transition",
            focusRing,
            scope === value
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:bg-input hover:text-foreground"
          )}
        >
          <bdi>{label}</bdi>
        </button>
      ))}
    </div>
  );
}
