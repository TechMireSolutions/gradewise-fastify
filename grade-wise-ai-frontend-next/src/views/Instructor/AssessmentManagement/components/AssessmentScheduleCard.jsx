"use client";

import { FiClock } from "react-icons/fi";
import { FormFieldError, Input, Label } from "@/components/ui/index.js";
import SettingChoice from "../../Institutes/components/SettingChoice.jsx";
import AttemptsField from "./AttemptsField.jsx";
import FormSectionCard from "./FormSectionCard.jsx";
import { getScheduleWarning, joinLocalTime, splitLocalTime } from "../utils/assessmentSchedule.js";

const CLOSING_RULES = [
  { value: true, label: "The exam ends for everyone" },
  { value: false, label: "Whoever has started keeps the full time" },
];

function TimeFields({ name, label, value, errors, onChange, onBlur, disabled }) {
  const parts = splitLocalTime(value);
  const field = (part, id, type, partLabel) => (
    <div>
      <Label htmlFor={id}>
        {label} {partLabel}
      </Label>
      <Input
        id={id}
        type={type}
        hasIcon={false}
        value={parts[part]}
        error={Boolean(errors[id])}
        aria-describedby={errors[id] ? `${id}-error` : undefined}
        onChange={(event) => onChange({ target: { name, value: joinLocalTime({ ...parts, [part]: event.target.value }) } })}
        onBlur={() => onBlur(id)}
        disabled={disabled}
      />
      <FormFieldError id={`${id}-error`} message={errors[id]} />
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {field("date", name, "date", "date")}
      {field("time", `${name}-time`, "time", "time")}
    </div>
  );
}

/** How often and when students can take the assessment. `institute` is `{ name, endsAtClose }`, or null for a private one. */
export default function AssessmentScheduleCard({ formData, totalSeconds, institute, errors, onChange, onBlur, disabled }) {
  const endsAtClose = institute ? institute.endsAtClose : formData.endsAtClose;
  const warning = getScheduleWarning(formData, { totalSeconds, endsAtClose });
  const shared = { errors, onChange, onBlur, disabled };
  return (
    <FormSectionCard id="schedule-title" icon={FiClock} title="Attempts and Times" description="How often and when students can take it">
      <AttemptsField value={formData.maxAttempts} error={errors.maxAttempts} onChange={onChange} onBlur={onBlur} disabled={disabled} />
      <div className="border-t border-border pt-6">
        <h3 className="text-sm font-medium text-secondary-foreground">Opening and closing times</h3>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground text-pretty">
          Optional. Without an opening time, students can start at once. Without a closing time, it never closes. Times are in
          your time zone, {Intl.DateTimeFormat().resolvedOptions().timeZone}.
        </p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <TimeFields name="opensAt" label="Opening" value={formData.opensAt} {...shared} />
        <TimeFields name="closesAt" label="Closing" value={formData.closesAt} {...shared} />
      </div>
      {warning && (
        <p role="status" className="text-sm font-medium text-amber-700 dark:text-amber-400 text-pretty">
          {warning}
        </p>
      )}
      {formData.closesAt &&
        (institute ? (
          <p className="text-sm text-secondary-foreground text-pretty">
            {institute.endsAtClose
              ? "At the closing time the exam ends for everyone. "
              : "Whoever has started before the closing time keeps the full time. "}
            <bdi>{institute.name}</bdi> decides this in its settings.
          </p>
        ) : (
          <SettingChoice
            name="endsAtClose"
            legend="What happens at the closing time?"
            options={CLOSING_RULES}
            value={formData.endsAtClose}
            onChange={(value) => onChange({ target: { name: "endsAtClose", value } })}
            disabled={disabled}
          />
        ))}
    </FormSectionCard>
  );
}
