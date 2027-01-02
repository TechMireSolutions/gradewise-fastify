import { useState } from "react";
import { FormFieldError, Input } from "@/components/ui/index.js";
import { label as labelClass } from "@/lib/ui.js";
import { getDurationPresets } from "../utils/questionBlockTypes.js";
import { fromDurationParts, toDurationParts } from "../utils/durationParts.js";
import DurationPresets from "./DurationPresets.jsx";

const PARTS = [
  { part: "minutes", name: "Minutes", unit: "min", idPrefix: "duration" },
  { part: "seconds", name: "Seconds", unit: "sec", idPrefix: "duration-seconds" },
];

/** The time for each question of a block, in minutes and seconds. The block itself keeps seconds. */
export default function BlockDurationField({ block, index, error, onChange, onBlur, disabled }) {
  const value = block.durationPerQuestion;
  const [typed, setTyped] = useState(null);
  // What is being typed stays as it is, such as an empty field or 90 seconds, until the value changes in another way.
  const parts = typed && fromDurationParts(typed) === String(value ?? "") ? typed : toDurationParts(value);
  const labelId = `duration-label-${index}`;
  const errorId = `duration-${index}-error`;

  const change = (part, text) => {
    const next = { ...parts, [part]: text };
    setTyped(next);
    onChange(index, "durationPerQuestion", fromDurationParts(next));
  };
  // Going from the minutes to the seconds is not leaving the time.
  const handleBlur = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setTyped(null);
    onBlur?.(index, "durationPerQuestion");
  };

  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className={labelClass}>
        Time per question
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-4" onBlur={handleBlur}>
          {PARTS.map(({ part, name, unit, idPrefix }) => (
            <div key={part} className="flex items-center gap-2">
              <div className="w-20">
                <Input
                  type="number"
                  id={`${idPrefix}-${index}`}
                  name={`${idPrefix}-${index}`}
                  hasIcon={false}
                  inputMode="numeric"
                  min={0}
                  step="1"
                  value={parts[part]}
                  error={Boolean(error)}
                  aria-label={name}
                  aria-describedby={error ? errorId : undefined}
                  aria-errormessage={error ? errorId : undefined}
                  onChange={(event) => change(part, event.target.value)}
                  disabled={disabled}
                />
              </div>
              <span className="text-sm text-muted-foreground" aria-hidden="true">
                {unit}
              </span>
            </div>
          ))}
        </div>
        <DurationPresets
          presets={getDurationPresets(block.questionType)}
          value={value}
          onChange={(seconds) => onChange(index, "durationPerQuestion", String(seconds))}
          disabled={disabled}
        />
      </div>
      <FormFieldError id={errorId} message={error} />
    </div>
  );
}
