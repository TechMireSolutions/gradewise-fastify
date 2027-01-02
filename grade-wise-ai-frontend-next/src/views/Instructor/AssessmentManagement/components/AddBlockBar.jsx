import { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { Button, DialogShell } from "@/components/ui/index.js";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { QUESTION_TYPE_LIST } from "../utils/questionBlockTypes.js";

/** One button that opens the list of question types, where there is no room for a button each. */
function TypeListButton({ onAdd, disabled }) {
  const [isOpen, setIsOpen] = useState(false);

  const choose = (type) => {
    setIsOpen(false);
    onAdd(type);
  };

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setIsOpen(true)} disabled={disabled} className="w-full">
        <FiPlus aria-hidden="true" />
        Add a question block
      </Button>
      <DialogShell isOpen={isOpen} onClose={() => setIsOpen(false)} title="Add a question block" maxWidth="max-w-md">
        <ul className="p-2">
          {QUESTION_TYPE_LIST.map(({ value, label: name, description, barClass }) => (
            <li key={value}>
              <button
                type="button"
                onClick={() => choose(value)}
                className={cn("flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-btn-secondary", focusRing)}
              >
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", barClass)} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">{name}</span>
                  <span className="block text-xs text-muted-foreground text-pretty">{description}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </DialogShell>
    </>
  );
}

/** Adds a question block: a button for each type or, on a phone, a list of them. `onAdd` gets the type. */
export default function AddBlockBar({ label, canAdd, onAdd, disabled }) {
  const isDisabled = disabled || !canAdd;
  return (
    <div role="group" aria-label={label} className="space-y-3 border-dashed border-border @md:rounded-lg @md:border @md:bg-input/60 @md:p-4">
      <div className={cn("flex flex-wrap items-center justify-between gap-2", canAdd && "@max-md:hidden")}>
        <span className="text-xs font-semibold text-muted-foreground @max-md:hidden">{label}</span>
        {!canAdd && (
          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
            Maximum {ASSESSMENT_LIMITS.MAX_BLOCKS} blocks reached
          </span>
        )}
      </div>
      <div className="@md:hidden">
        <TypeListButton onAdd={onAdd} disabled={isDisabled} />
      </div>
      <div className="flex flex-wrap gap-2 @max-md:hidden">
        {QUESTION_TYPE_LIST.map((typeMeta) => (
          <button
            key={typeMeta.value}
            type="button"
            onClick={() => onAdd(typeMeta.value)}
            disabled={isDisabled}
            className={cn(btnSm.secondary, "disabled:opacity-40", focusRing)}
          >
            <span className={cn("h-2 w-2 rounded-full shrink-0", typeMeta.barClass)} aria-hidden="true" />
            <FiPlus className="text-sm" aria-hidden="true" />
            {typeMeta.label}
          </button>
        ))}
      </div>
    </div>
  );
}
