import { cn } from "@/lib/cn.js";
import { focusRing, gradient } from "@/lib/ui.js";
import { FormFieldError, Label } from "@/components/ui";
import { getErrorProps } from "@/components/ui/fieldProps.js";

const TONES = {
  indigo: { icon: gradient.brand, focus: "focus-within:border-indigo-500 focus-within:ring-indigo-500/25" },
  emerald: { icon: gradient.emerald, focus: "focus-within:border-emerald-500 focus-within:ring-emerald-500/25" },
  purple: { icon: gradient.primary, focus: "focus-within:border-purple-500 focus-within:ring-purple-500/25" },
  orange: { icon: gradient.amber, focus: "focus-within:border-orange-500 focus-within:ring-orange-500/25" },
  rose: {
    icon: gradient.danger,
    focus: "focus-within:border-rose-500 focus-within:ring-rose-500/25",
  },
  teal: {
    icon: gradient.teal,
    focus: "focus-within:border-teal-500 focus-within:ring-teal-500/25",
  },
  violet: { icon: gradient.primary, focus: "focus-within:border-violet-500 focus-within:ring-violet-500/25" },
  amber: { icon: gradient.amber, focus: "focus-within:border-amber-500 focus-within:ring-amber-500/25" },
};

const INPUT = "w-full bg-transparent outline-none text-base sm:text-sm font-medium text-foreground";
const DATE_INPUT = "focus:outline-none [color-scheme:light] dark:[color-scheme:dark]";

/**
 * A labeled paper setting with an icon in front. `aside` sits opposite the label.
 */
export default function PaperField({
  id,
  label,
  icon: Icon,
  tone,
  type = "text",
  isWide = false,
  aside,
  error,
  hint,
  ...inputProps
}) {
  const errorProps = getErrorProps({ id, error });
  const isTextarea = type === "textarea";
  const isDateOrTime = type === "date" || type === "time";

  return (
    <div className="group">
      {aside !== undefined ? (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <Label htmlFor={id} className="mb-0">{label}</Label>
          {aside}
        </div>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      <div
        dir={isDateOrTime ? "ltr" : undefined}
        className={cn(
          "flex gap-3 bg-input p-3 rounded-xl border border-border focus-within:ring-2 transition duration-200",
          isTextarea ? "items-start" : "items-center min-h-[54px]",
          isWide && "sm:gap-4",
          TONES[tone].focus,
          error && "border-red-500"
        )}
      >
        <div
          className={cn(
            "text-white p-2.5 rounded-xl flex-shrink-0 shadow-sm",
            isTextarea && "mt-1",
            TONES[tone].icon
          )}
        >
          <Icon className="text-base" />
        </div>
        {isTextarea ? (
          <textarea
            id={id}
            name={id}
            className={cn(
              INPUT,
              "[field-sizing:content] min-h-[5.5rem] max-h-[16rem] resize-y placeholder:text-subtle-foreground"
            )}
            {...inputProps}
            {...errorProps}
          />
        ) : (
          <input
            id={id}
            name={id}
            type={type}
            className={cn(INPUT, "min-h-11", isDateOrTime ? DATE_INPUT : "placeholder:text-subtle-foreground")}
            {...inputProps}
            {...errorProps}
          />
        )}
      </div>
      {hint && (
        <p role="status" className="mt-1.5 text-xs text-amber-800 dark:text-amber-300">{hint}</p>
      )}
      <FormFieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Fills a field with the value worked out from the question blocks. */
export function AutoFillButton({ icon: Icon, className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "-my-3 inline-flex min-h-11 px-2 rounded-xl items-center gap-1 text-xs font-semibold hover:underline cursor-pointer",
        focusRing,
        className
      )}
      {...props}
    >
      <Icon className="text-xs" />
      {children}
    </button>
  );
}
