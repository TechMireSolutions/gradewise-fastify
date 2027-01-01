"use client";

import { Label, Select } from "@/components/ui/index.js";
import { findQuestionType, getSettingOption } from "@/config/questionTypes/index.js";
import BlockInputField from "./BlockInputField.jsx";

function SettingHint({ id, children }) {
  return children ? <p id={id} className="mt-1 text-xs text-muted-foreground text-pretty">{children}</p> : null;
}

function OptionSetting({ id, setting, settings, onChange, disabled }) {
  const { label, options } = setting;
  const chosen = getSettingOption(setting, settings);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        name={id}
        value={options.indexOf(chosen)}
        aria-describedby={chosen.hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(options[Number(event.target.value)].value)}
        disabled={disabled}
      >
        {options.map((option, optionIndex) => (
          <option key={option.label} value={optionIndex}>
            {option.label}
          </option>
        ))}
      </Select>
      <SettingHint id={`${id}-hint`}>{chosen.hint}</SettingHint>
    </div>
  );
}

/** The choices that only this question type has, such as the style of multiple choice questions. */
export default function BlockSettingsFields({ block, index, errors, onChange, onBlur, disabled }) {
  const settings = findQuestionType(block.questionType)?.settings;
  if (!settings) return null;

  return (
    <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
      {settings.map((setting) => {
        const { name, label, options, min, max, step, hint, default: usual } = setting;
        const id = `${name}-${index}`;
        const change = (value) => onChange(index, "settings", { ...block.settings, [name]: value });
        if (options) return <OptionSetting key={name} id={id} setting={setting} settings={block.settings} onChange={change} disabled={disabled} />;
        return (
          <BlockInputField
            key={name}
            id={id}
            label={label}
            field={name}
            index={index}
            value={block.settings?.[name] ?? usual}
            error={errors[id]}
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            onChange={(_index, _field, value) => change(value)}
            onBlur={onBlur}
            disabled={disabled}
            required
          >
            <SettingHint>{hint}</SettingHint>
          </BlockInputField>
        );
      })}
    </div>
  );
}
