"use client";

import { useState } from "react";
import { FiBookmark, FiRefreshCw } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing, statusTone } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import { useMarkingSetActions } from "@/hooks/useMarkingSets.js";
import { getMarkingErrors } from "../utils/assessmentValidation.js";
import { getMarkingChoice, toMarkingSet } from "../utils/markingSets.js";
import MarkingInputs from "./MarkingInputs.jsx";
import MarkingSummary from "./MarkingSummary.jsx";
import MySetsDialog from "./MySetsDialog.jsx";
import TemplateNameDialog from "./TemplateNameDialog.jsx";

const SetOptions = ({ label, sets }) =>
  sets.length > 0 && (
    <optgroup label={label}>
      {sets.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </optgroup>
  );

/** What is said under the list, for a teacher who must use the institute's sets. */
function getRuleNote({ isAllowed, isOlder, chosen }) {
  if (!isAllowed) return "Your institute decides how this type is marked. Choose one of its sets.";
  if (isOlder && !chosen) return "Older rules, kept until you choose one of your institute's sets.";
  return "Your institute decides how this type is marked.";
}

/** Everything about how the questions of a block are marked. Students are shown these rules. */
export default function BlockMarkingFields({ block, index, choices, errors, onChange, onBlur, disabled }) {
  const [dialog, setDialog] = useState(null);
  const { create } = useMarkingSetActions();
  const choice = getMarkingChoice(block, choices);
  const { instituteSets, mySets, chosen, isOutdated, mustUseSet, isOlder, isAllowed } = choice;
  const id = `markingSet-${index}`;
  const sets = [...instituteSets, ...mySets];
  const pick = (set) => onChange(index, "markingSet", set);

  const openSave = () => {
    const wrong = Object.keys(getMarkingErrors(block));
    wrong.forEach((field) => onBlur?.(index, field === "criteria" ? "marking" : field));
    if (wrong.length === 0) setDialog("save");
  };

  return (
    <div role="group" aria-label={`Marking for block ${index + 1}`} className="space-y-4 border-t border-border/50 pt-3">
      <div>
        <Label htmlFor={id}>Marking set</Label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 basis-56">
            <Select
              id={id}
              value={chosen?.id ?? ""}
              error={!isAllowed}
              aria-describedby={`${id}-hint`}
              onChange={(event) => pick(sets.find((set) => String(set.id) === event.target.value) ?? null)}
              disabled={disabled}
            >
              {(!mustUseSet || !chosen) && (
                <option value="">{!mustUseSet ? "Own rules" : isOlder ? "Older rules" : "Choose a set"}</option>
              )}
              <SetOptions label="Your institute" sets={instituteSets} />
              <SetOptions label="My sets" sets={mySets} />
            </Select>
          </div>
          {!mustUseSet && !chosen && (
            <button type="button" onClick={openSave} disabled={disabled} className={cn(btnSm.secondary, focusRing)}>
              <FiBookmark aria-hidden="true" />
              Save as set
            </button>
          )}
          {!mustUseSet && choices?.mySets.length > 0 && (
            <button type="button" onClick={() => setDialog("manage")} disabled={disabled} className={cn(btnSm.secondary, focusRing)}>
              Manage my sets
            </button>
          )}
        </div>
        <p id={`${id}-hint`} className={cn("mt-1 text-xs text-pretty", isAllowed ? "text-muted-foreground" : "font-medium text-red-700 dark:text-red-400")}>
          {mustUseSet ? getRuleNote(choice) : "A set fills in the marking below. Change anything there to go on with your own rules."}
        </p>
        {choices?.hasFailed && (
          <p role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
            The marking sets could not be loaded.
            <button type="button" onClick={choices.reload} className={cn(btnSm.secondary, focusRing)}>
              Try again
            </button>
          </p>
        )}
      </div>

      {isOutdated && (
        <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm", statusTone.info)}>
          <p className="min-w-0 text-pretty">
            “<bdi>{chosen.name}</bdi>” has changed since. This block keeps the rules it had.
          </p>
          <button type="button" onClick={() => pick(chosen)} disabled={disabled} className={cn(btnSm.secondary, focusRing)}>
            <FiRefreshCw aria-hidden="true" />
            Update block
          </button>
        </div>
      )}

      {!mustUseSet && <MarkingInputs block={block} index={index} errors={errors} onChange={onChange} onBlur={onBlur} disabled={disabled} />}
      {mustUseSet && isAllowed && <MarkingSummary marking={block} />}

      <TemplateNameDialog
        isOpen={dialog === "save"}
        noun="marking set"
        title="Save as marking set"
        subtitle="Keeps the marks, the penalty and the marking rules"
        submitLabel="Save set"
        onSubmit={async (name) => pick(await create(toMarkingSet(name, block)))}
        onClose={() => setDialog(null)}
      />
      {dialog === "manage" && <MySetsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
