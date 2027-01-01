import usePublicSettings from "@/hooks/usePublicSettings.js";
import { inWords } from "@/utils/inWords.js";
import { cn } from "@/lib/cn.js";

const getMethods = ({ invitationDays, temporaryPasswordDays }) => [
  {
    value: "invite",
    label: "Email each student a link",
    hint: `They choose their own password. The link works for ${inWords(invitationDays, "day")}. Best when the addresses are real and checked.`,
  },
  {
    value: "temporary_password",
    label: "Give out temporary passwords",
    hint: `You download the list and hand it out. Each student must choose a new password at the first sign-in, within ${inWords(temporaryPasswordDays, "day")}.`,
  },
];

/** How new students get into their accounts. */
export default function SignInMethodField({ value, onChange, disabled = false }) {
  const { times } = usePublicSettings();
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-foreground">How will they sign in the first time?</legend>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {getMethods(times).map((method) => (
          <label
            key={method.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors",
              value === method.value ? "border-primary bg-primary/10" : "border-border bg-input/50 hover:border-primary/30"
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
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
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
