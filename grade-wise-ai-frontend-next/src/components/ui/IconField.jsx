import FormFieldError from "./FormFieldError.jsx";
import Input from "./Input.jsx";
import Label from "./Label.jsx";

const EMAIL_PROPS = {
  autoComplete: "email",
  autoCorrect: "off",
  autoCapitalize: "none",
  spellCheck: false,
};

/** Labelled text box with a leading icon and its error message. */
export default function IconField({
  id,
  label,
  icon: Icon,
  error,
  type = "text",
  ...inputProps
}) {
  const errorId = `${id}-error`;

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon
          className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10"
          aria-hidden="true"
        />
        <Input
          id={id}
          type={type}
          error={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...(type === "email" ? EMAIL_PROPS : {})}
          {...inputProps}
        />
      </div>
      <FormFieldError id={errorId} message={error} />
    </div>
  );
}
