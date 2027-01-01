"use client";

import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { MARGIN_KINDS } from "@/config/questionTypes/numerical.js";
import { getPenalty } from "@/utils/markingRules.js";
import BlockInputField from "./BlockInputField.jsx";
import CriteriaEditor from "./CriteriaEditor.jsx";
import { getDefaultMarking, getFairPenalty } from "../utils/blockMarking.js";
import { focusField } from "../utils/focusField.js";

/** The two ways of marking that a teacher chooses between, for the types that have them. */
function MarkingChoice({ setting, choice, block, index, onChange, disabled }) {
  const id = `marking-${index}`;
  const isYes = block.marking?.[setting] ?? choice.isYesByDefault ?? false;
  return (
    <div>
      <Label htmlFor={id}>{choice.label}</Label>
      <Select
        id={id}
        value={isYes ? "yes" : "no"}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(index, "marking", { [setting]: event.target.value === "yes" })}
        disabled={disabled}
      >
        <option value="yes">{choice.yes}</option>
        <option value="no">{choice.no}</option>
      </Select>
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground text-pretty">
        {isYes ? choice.yesHint : choice.noHint}
      </p>
    </div>
  );
}

/** How far from the right number an answer may be. */
function MarginFields({ margin = { kind: "exact" }, index, error, onChange, onBlur, disabled }) {
  const kindId = `margin-kind-${index}`;
  const valueId = `margin-${index}`;
  const { hint, inputLabel, max } = MARGIN_KINDS.find(({ value }) => value === margin.kind) ?? MARGIN_KINDS[0];
  return (
    <>
      <div>
        <Label htmlFor={kindId}>Accepted numbers</Label>
        <Select
          id={kindId}
          value={margin.kind}
          aria-describedby={`${kindId}-hint`}
          onChange={(event) => onChange({ kind: event.target.value, ...(event.target.value !== "exact" && { value: margin.value ?? 1 }) })}
          disabled={disabled}
        >
          {MARGIN_KINDS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <p id={`${kindId}-hint`} className="mt-1 text-xs text-muted-foreground text-pretty">{hint} Students are told.</p>
      </div>
      {inputLabel && (
        <BlockInputField
          id={valueId}
          label={inputLabel}
          field="margin"
          index={index}
          value={margin.value}
          error={error}
          inputMode="decimal"
          min={0}
          max={max}
          step="any"
          onChange={(_index, _field, value) => onChange({ ...margin, value })}
          onBlur={onBlur}
          disabled={disabled}
          required
        />
      )}
    </>
  );
}

function getPenaltyHint(block) {
  if (getPenalty({ ...block, negativeMarks: 1 }) === 0) return "Answers that the AI marks never lose marks, so this has no effect here.";
  const ownHint = findQuestionType(block.questionType)?.marking?.getPenaltyHint?.(block);
  if (ownHint) return ownHint;
  const fair = getFairPenalty(block);
  return fair === null
    ? "Taken for a wrong answer. Use 0 for no penalty."
    : `Taken for a wrong answer. Use 0 for no penalty. At -${fair}, random guessing gains nothing on average.`;
}

/** The marks, the penalty and the rule of the question type, of a block or of a marking set. */
export default function MarkingInputs({ block, index, errors, onChange, onBlur, disabled }) {
  const posId = `positiveMarks-${index}`;
  const negId = `negativeMarks-${index}`;
  const inputProps = { index, onChange, onBlur, disabled };
  const { setting, choice, applies } = findQuestionType(block.questionType)?.marking ?? {};
  const setMarking = (marking) => onChange(index, "marking", marking);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
        <BlockInputField
          {...inputProps}
          id={posId}
          label="Positive Marks (Per Correct)"
          field="positiveMarks"
          value={block.positiveMarks}
          error={errors[posId]}
          inputMode="decimal"
          min={ASSESSMENT_LIMITS.MIN_MARKS}
          max={ASSESSMENT_LIMITS.MAX_MARKS}
          step="any"
          required
        />
        <BlockInputField
          {...inputProps}
          id={negId}
          label="Negative Marks (Deduction)"
          field="negativeMarks"
          value={block.negativeMarks ?? 0}
          error={errors[negId]}
          type="text"
          inputMode="decimal"
          placeholder="-0.25 (or 0)"
        >
          <p className="mt-1 text-xs text-muted-foreground text-pretty">{getPenaltyHint(block)}</p>
        </BlockInputField>
        {choice && applies?.(block) !== false && <MarkingChoice setting={setting} choice={choice} block={block} index={index} onChange={onChange} disabled={disabled} />}
        {setting === "margin" && (
          <MarginFields {...inputProps} margin={block.marking?.margin} error={errors[`margin-${index}`]} onChange={(margin) => setMarking({ margin })} />
        )}
      </div>

      {setting === "criteria" &&
        (block.marking?.criteria ? (
          <CriteriaEditor
            index={index}
            criteria={block.marking.criteria}
            error={errors[`criteria-${index}`]}
            onChange={(criteria) => setMarking({ criteria })}
            onBlur={() => onBlur?.(index, "marking")}
            disabled={disabled}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 text-sm text-muted-foreground text-pretty">
              The AI chooses what to look for in each question, and students are not told.
            </p>
            <button
              type="button"
              onClick={() => {
                setMarking(getDefaultMarking(block.questionType));
                focusField(`criteria-${index}`);
              }}
              disabled={disabled}
              className={cn(btnSm.secondary, focusRing)}
            >
              Set criteria
            </button>
          </div>
        ))}
    </div>
  );
}
