import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { label as labelClass } from "@/lib/ui.js";
import { describeMarking } from "@/utils/markingRules.js";
import BlockInputField from "./BlockInputField.jsx";

/** The marks for a correct answer. `isFixed` shows them only, where the institute's marking set decides. */
export default function BlockMarksField({ block, index, label, isFixed = false, errors, onChange, onBlur, disabled }) {
  const id = `positiveMarks-${index}`;
  if (isFixed) {
    return (
      <div>
        <p className={labelClass}>{label}</p>
        <p className="flex min-h-11 items-center text-sm tabular-nums text-foreground">{describeMarking(block).marks}</p>
        <p className="mt-1 text-xs text-muted-foreground text-pretty">From the marking set</p>
      </div>
    );
  }
  return (
    <BlockInputField
      id={id}
      label={label}
      field="positiveMarks"
      index={index}
      value={block.positiveMarks}
      error={errors[id]}
      inputMode="decimal"
      min={ASSESSMENT_LIMITS.MIN_MARKS}
      max={ASSESSMENT_LIMITS.MAX_MARKS}
      step="any"
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      required
    />
  );
}
