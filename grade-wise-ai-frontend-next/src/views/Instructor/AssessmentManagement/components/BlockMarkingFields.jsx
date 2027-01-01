"use client";

import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { getPenalty } from "@/utils/markingRules.js";
import BlockInputField from "./BlockInputField.jsx";
import CriteriaEditor from "./CriteriaEditor.jsx";
import { getDefaultMarking, getFairPenalty } from "../utils/blockMarking.js";
import { focusField } from "../utils/focusField.js";

/** The two ways of marking that a teacher chooses between, for the types that have them. */
const CHOICES = {
  matching: {
    setting: "perPair",
    label: "Marks for matching",
    yes: "For each correct pair",
    no: "All or nothing",
    yesHint: "3 of 4 pairs correct gives three quarters of the marks.",
    noHint: "One wrong pair loses all the marks.",
  },
  fill_in_the_blank: {
    setting: "acceptsSameMeaning",
    label: "Accepted answers",
    yes: "Same meaning",
    no: "Exact word only",
    yesHint: "The AI accepts other words with the same meaning, and can give part of the marks.",
    noHint: "Marked at once without AI. Capital letters do not matter, but spelling does.",
    isYesByDefault: true,
  },
};

function MarkingChoice({ block, index, onChange, disabled }) {
  const { setting, label, yes, no, yesHint, noHint, isYesByDefault = false } = CHOICES[block.questionType];
  const id = `marking-${index}`;
  const isYes = block.marking?.[setting] ?? isYesByDefault;
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        value={isYes ? "yes" : "no"}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(index, "marking", { [setting]: event.target.value === "yes" })}
        disabled={disabled}
      >
        <option value="yes">{yes}</option>
        <option value="no">{no}</option>
      </Select>
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground text-pretty">
        {isYes ? yesHint : noHint}
      </p>
    </div>
  );
}

function getPenaltyHint(block) {
  const { questionType, marking } = block;
  if (getPenalty({ ...block, negativeMarks: 1 }) === 0) return "Answers that the AI marks never lose marks, so this has no effect here.";
  if (questionType === "matching" && marking?.perPair) return "Taken only when no pair is correct. Use 0 for no penalty.";
  const fair = getFairPenalty(block);
  return fair === null
    ? "Taken for a wrong answer. Use 0 for no penalty."
    : `Taken for a wrong answer. Use 0 for no penalty. At -${fair}, random guessing gains nothing on average.`;
}

/** Everything about how the questions of a block are marked. Students are shown these rules. */
export default function BlockMarkingFields({ block, index, errors, onChange, onBlur, disabled }) {
  const posId = `positiveMarks-${index}`;
  const negId = `negativeMarks-${index}`;
  const inputProps = { index, onChange, onBlur, disabled };
  const setMarking = (marking) => onChange(index, "marking", marking);

  return (
    <div role="group" aria-label={`Marking for block ${index + 1}`} className="space-y-4 border-t border-border/50 pt-3">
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
        {CHOICES[block.questionType] && <MarkingChoice block={block} index={index} onChange={onChange} disabled={disabled} />}
      </div>

      {block.questionType === "short_answer" &&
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
                setMarking(getDefaultMarking("short_answer"));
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
