"use client";

import { cn } from "@/lib/cn.js";
import { Input, Label } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { getFixedSize, getSize } from "@/config/questionTypes/index.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";

/** How large each question is, for the types that have a size, or a few words about the type. */
export default function BlockTypeFields({
  block,
  index,
  errors = {},
  onChange,
  onBlur,
  disabled = false,
}) {
  const { size, info } = getTypeMeta(block.questionType);
  const fixedSize = getFixedSize(block);

  if (fixedSize) {
    return <p className="rounded-lg border border-border bg-input p-3.5 text-xs text-secondary-foreground text-pretty">{fixedSize.text}</p>;
  }
  if (!size) {
    return info ? <div className={cn("rounded-lg border p-3.5 text-xs text-pretty", info.className)}>{info.text}</div> : null;
  }

  const [field] = Object.keys(size.fields);
  const fieldId = `${size.inputId}-${index}`;
  return (
    <div>
      <Label htmlFor={fieldId}>{size.label}</Label>
      <Input
        type="number"
        inputMode="numeric"
        id={fieldId}
        name={`${field}-${index}`}
        hasIcon={false}
        min={size.min}
        max={size.max}
        step="1"
        value={getSize(size, block) ?? ""}
        error={Boolean(errors[fieldId])}
        aria-describedby={errors[fieldId] ? `${fieldId}-error` : undefined}
        onChange={(e) => onChange(index, field, e.target.value)}
        onBlur={() => onBlur?.(index, field)}
        disabled={disabled}
        required
      />
      <p className="mt-1 text-xs text-muted-foreground text-pretty">{size.hint}</p>
      <FormFieldError id={`${fieldId}-error`} message={errors[fieldId]} />
    </div>
  );
}
