"use client";

import { useState } from "react";
import useFormFields from "@/hooks/useFormFields.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import DialogActions from "./DialogActions.jsx";
import DialogShell from "./DialogShell.jsx";
import FormFieldError from "./FormFieldError.jsx";
import Input from "./Input.jsx";
import Label from "./Label.jsx";
import PasswordInput from "./PasswordInput.jsx";
import Select from "./Select.jsx";
import Textarea from "./Textarea.jsx";

function Field({ field, value, error, onChange }) {
  const { name, label, hint, options, isHalf, ...props } = field;
  const id = `dialog-${name}`;
  const shared = {
    id,
    name,
    value,
    onChange,
    error: Boolean(error),
    "aria-describedby": [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
  };
  return (
    <div className={isHalf ? undefined : "sm:col-span-2"}>
      <Label htmlFor={id}>{label}</Label>
      {options ? (
        <Select {...shared}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      ) : props.type === "password" ? (
        <PasswordInput {...shared} {...props} />
      ) : props.rows ? (
        <Textarea {...shared} {...props} />
      ) : (
        <Input hasIcon={false} autoComplete="off" {...shared} {...props} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground text-pretty">
          {hint}
        </p>
      )}
      <FormFieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/**
 * A dialog with a small form. `fields` is `[{ name, label, hint, options, ...input props }]`;
 * with `options` a field is a list to choose from, with `type: "password"` its text can be shown, with `rows` it holds several lines, and two fields with `isHalf` share a line. `onSubmit(values)` saves and closes, and what
 * it rejects with is shown in the dialog. Show it only while it is open.
 */
export default function FormDialog({ title, subtitle, icon, fields, schema, initialValues, submitLabel, onSubmit, onClose, children }) {
  const ids = Object.fromEntries(fields.map(({ name }) => [name, `dialog-${name}`]));
  const { formData, errors, handleChange, validate } = useFormFields(initialValues, ids);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate(schema)) return;
    setIsSaving(true);
    setFailure(null);
    try {
      await onSubmit(formData);
    } catch (error) {
      setFailure(getErrorMessage(error, "Nothing was saved. Please try again."));
      setIsSaving(false);
    }
  };

  return (
    <DialogShell isOpen onClose={onClose} title={title} subtitle={subtitle} icon={icon} preventClose={isSaving}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5 p-4 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          {fields.map((field) => (
            <Field key={field.name} field={field} value={formData[field.name]} error={errors[field.name]} onChange={handleChange} />
          ))}
        </div>
        {children}
        <FormFieldError message={failure} />
        <DialogActions onCancel={onClose} loading={isSaving} loadingLabel="Saving...">
          {submitLabel}
        </DialogActions>
      </form>
    </DialogShell>
  );
}
