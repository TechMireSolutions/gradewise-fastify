"use client";

import { FiPlus, FiTrash2 } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { FormFieldError, Input, Textarea } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { addCriterion, getTotalWeight, shareEqually } from "../utils/blockMarking.js";
import { focusField } from "../utils/focusField.js";

/** What the AI marks short answers on, each with its share of the marks. */
export default function CriteriaEditor({ index, criteria, error, onChange, onBlur, disabled }) {
  const groupId = `criteria-${index}`;
  const total = getTotalWeight(criteria);

  const edit = (row, field, value) => onChange(criteria.map((one, i) => (i === row ? { ...one, [field]: value } : one)));
  const add = () => {
    onChange(addCriterion(criteria));
    focusField(`${groupId}-name-${criteria.length}`);
  };
  const remove = (row) => {
    onChange(criteria.toSpliced(row, 1));
    focusField(groupId);
  };

  return (
    <fieldset id={groupId} tabIndex={-1} className="min-w-0 space-y-3 focus:outline-hidden" aria-describedby={`${groupId}-hint${error ? ` ${groupId}-error` : ""}`}>
      <legend className="mb-1 text-sm font-medium text-secondary-foreground">Marking criteria</legend>
      <p id={`${groupId}-hint`} className="text-xs text-muted-foreground text-pretty">
        The AI gives marks for each one. Students see them before and during the exam. Write in the exam&apos;s
        language; only the three standard names are translated.
      </p>
      <ul className="space-y-2">
        {criteria.map(({ id, name, weight, description }, row) => (
          <li key={id} className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-2 @sm:grid-cols-[minmax(0,1fr)_5.5rem_2.75rem]">
            {/* On a phone the name has a line of its own, so that it can be read. */}
            <div className="col-span-full @sm:col-span-1">
              <Input
                id={`${groupId}-name-${row}`}
                aria-label={`Criterion ${row + 1}`}
                hasIcon={false}
                dir="auto"
                value={name}
                maxLength={ASSESSMENT_LIMITS.MAX_CRITERION_NAME}
                placeholder="For example: Use of examples"
                onChange={(event) => edit(row, "name", event.target.value)}
                onBlur={onBlur}
                disabled={disabled}
              />
            </div>
            <div className="relative">
              <Input
                type="number"
                inputMode="numeric"
                aria-label={`Weight of criterion ${row + 1} in percent`}
                hasIcon={false}
                min={1}
                max={100}
                step="1"
                value={weight}
                onChange={(event) => edit(row, "weight", event.target.value)}
                onBlur={onBlur}
                disabled={disabled}
                className="pe-7 tabular-nums"
              />
              <span aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                %
              </span>
            </div>
            <button
              type="button"
              aria-label={`Remove criterion ${row + 1}`}
              onClick={() => remove(row)}
              disabled={disabled || criteria.length === 1}
              className={cn(
                "flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50",
                focusRing
              )}
            >
              <FiTrash2 aria-hidden="true" />
            </button>
            <div className="col-span-full">
              {description === undefined ? (
                <button
                  type="button"
                  aria-label={`Add a description to criterion ${row + 1}`}
                  onClick={() => {
                    edit(row, "description", "");
                    focusField(`${groupId}-description-${row}`);
                  }}
                  disabled={disabled}
                  className={cn(btnSm.secondary, focusRing)}
                >
                  <FiPlus aria-hidden="true" />
                  Add description
                </button>
              ) : (
                <Textarea
                  id={`${groupId}-description-${row}`}
                  aria-label={`What earns the marks of criterion ${row + 1}`}
                  rows={2}
                  dir="auto"
                  value={description}
                  maxLength={ASSESSMENT_LIMITS.MAX_CRITERION_DESCRIPTION}
                  placeholder="What earns these marks? For example: Gives at least one real example"
                  onChange={(event) => edit(row, "description", event.target.value)}
                  onBlur={onBlur}
                  disabled={disabled}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={disabled || criteria.length >= ASSESSMENT_LIMITS.MAX_CRITERIA}
          className={cn(btnSm.secondary, focusRing)}
        >
          <FiPlus aria-hidden="true" />
          Add criterion
        </button>
        <button type="button" onClick={() => onChange(shareEqually(criteria))} disabled={disabled} className={cn(btnSm.secondary, focusRing)}>
          Share equally
        </button>
        <p role="status" className={cn("ms-auto text-sm font-medium tabular-nums", total === 100 ? "text-muted-foreground" : "text-amber-700 dark:text-amber-400")}>
          Total {total}%
        </p>
      </div>
      <FormFieldError id={`${groupId}-error`} message={error} />
    </fieldset>
  );
}
