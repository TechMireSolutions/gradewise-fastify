"use client";

import { FaCheckCircle } from "react-icons/fa";
import { FormFieldError, Label, PasswordInput } from "@/components/ui/index.js";

export default function ConfirmPasswordField({
  id = "confirmPassword",
  name = "confirmPassword",
  label = "Confirm Password",
  value,
  password,
  onChange,
  error,
  placeholder = "Re-enter password",
  required = false,
  showMismatchWarning = true,
  autoComplete = "new-password",
}) {
  const isMatching = Boolean(password) && Boolean(value) && password === value;
  const isMismatched = showMismatchWarning && Boolean(value) && password !== value;
  const errorId = `${id}-error`;
  const mismatchId = `${id}-mismatch`;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <Label htmlFor={id} required={required} className="mb-0">
          {label}
        </Label>
        {isMatching && (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <FaCheckCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Passwords match</span>
          </span>
        )}
      </div>

      <PasswordInput
        id={id}
        name={name}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        error={Boolean(error || isMismatched)}
        aria-describedby={error ? errorId : isMismatched ? mismatchId : undefined}
        placeholder={placeholder}
        required={required}
      />

      <FormFieldError id={errorId} message={error} />
      {!error && isMismatched && (
        <FormFieldError
          id={mismatchId}
          tone="warning"
          message="Passwords do not match yet"
        />
      )}
    </div>
  );
}
