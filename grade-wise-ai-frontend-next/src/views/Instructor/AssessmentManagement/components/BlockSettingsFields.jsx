"use client";

import { Label, Select } from "@/components/ui/index.js";
import { findQuestionType, getSettingOption } from "@/config/questionTypes/index.js";

/** The choices that only this question type has, such as the style of multiple choice questions. */
export default function BlockSettingsFields({ block, index, onChange, disabled }) {
  const settings = findQuestionType(block.questionType)?.settings;
  if (!settings) return null;

  return (
    <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
      {settings.map((setting) => {
        const { name, label, options } = setting;
        const id = `${name}-${index}`;
        const chosen = getSettingOption(setting, block.settings);
        return (
          <div key={name}>
            <Label htmlFor={id}>{label}</Label>
            <Select
              id={id}
              name={id}
              value={options.indexOf(chosen)}
              aria-describedby={chosen.hint ? `${id}-hint` : undefined}
              onChange={(event) =>
                onChange(index, "settings", { ...block.settings, [name]: options[Number(event.target.value)].value })
              }
              disabled={disabled}
            >
              {options.map((option, optionIndex) => (
                <option key={option.label} value={optionIndex}>
                  {option.label}
                </option>
              ))}
            </Select>
            {chosen.hint && (
              <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground text-pretty">
                {chosen.hint}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
