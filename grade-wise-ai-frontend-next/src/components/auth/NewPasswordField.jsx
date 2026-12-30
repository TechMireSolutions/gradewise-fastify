"use client";

import { FormFieldError, Label, PasswordInput } from "@/components/ui/index.js";
import PasswordRequirements from "./PasswordRequirements.jsx";

/** Password box for choosing a new password, with the live list of rules below it. */
export default function NewPasswordField({
  id,
  name = "password",
  label = "Password",
  value,
  onChange,
  error,
  placeholder = "Min. 8 chars (upper, lower, number, symbol)",
  hideRulesWhenEmpty = false,
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <PasswordInput
        id={id}
        name={name}
        autoComplete="new-password"
        value={value}
        onChange={onChange}
        error={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-rules`}
        placeholder={placeholder}
        required
      />
      <FormFieldError id={`${id}-error`} message={error} />
      {(value || !hideRulesWhenEmpty) && (
        <div id={`${id}-rules`} className="mt-2.5">
          <PasswordRequirements password={value} />
        </div>
      )}
    </div>
  );
}
