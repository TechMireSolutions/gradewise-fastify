import { cn } from "@/lib/cn.js";

const METHODS = [
  {
    value: "invite",
    label: "Email each student a link",
    hint: "They choose their own password. The link works for 7 days. Best when the addresses are real and checked.",
  },
  {
    value: "temporary_password",
    label: "Give out temporary passwords",
    hint: "You download the list and hand it out. Each student must choose a new password at the first sign-in, within 30 days.",
  },
];

/** How new students get into their accounts. */
export default function SignInMethodField({ value, onChange, disabled = false }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-foreground">How will they sign in the first time?</legend>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {METHODS.map((method) => (
          <label
            key={method.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
              value === method.value ? "border-accent bg-indigo-500/10" : "border-border bg-input/50 hover:border-accent/30"
            )}
          >
            <input
              type="radio"
              name="sign-in-method"
              value={method.value}
              checked={value === method.value}
              onChange={() => onChange(method.value)}
              aria-describedby={`sign-in-${method.value}`}
              aria-label={method.label}
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-indigo-600"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">{method.label}</span>
              <span id={`sign-in-${method.value}`} className="mt-1 block text-sm text-muted-foreground text-pretty">
                {method.hint}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
