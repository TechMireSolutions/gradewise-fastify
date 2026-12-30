import { Input, Label } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";

/** One labeled input of a question block. `children` go between the input and its error. */
export default function BlockInputField({
  id,
  name = id,
  label,
  field,
  value,
  index,
  error,
  onChange,
  onBlur,
  children,
  ...inputProps
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        type="number"
        id={id}
        name={name}
        hasIcon={false}
        value={value ?? ""}
        error={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(index, field, e.target.value)}
        onBlur={() => onBlur?.(index, field)}
        {...inputProps}
      />
      {children}
      <FormFieldError id={`${id}-error`} message={error} />
    </div>
  );
}
