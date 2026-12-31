import { cn } from "@/lib/cn.js";

/** One setting of an institute as a question with a few answers. `options` is `[{ value, label }]`. */
export default function SettingChoice({ name, legend, hint, options, value, onChange, disabled }) {
  const hintId = `${name}-hint`;
  return (
    <fieldset disabled={disabled} aria-describedby={hint ? hintId : undefined}>
      <legend className="text-sm font-medium text-foreground text-pretty">{legend}</legend>
      {hint && (
        <p id={hintId} className="mt-1 max-w-prose text-sm text-muted-foreground text-pretty">
          {hint}
        </p>
      )}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {options.map((option) => (
          <label
            key={String(option.value)}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
              disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
              value === option.value ? "border-primary bg-primary/10 font-medium text-foreground" : "border-border text-secondary-foreground"
            )}
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
