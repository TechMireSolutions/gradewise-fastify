import { cn } from "@/lib/cn.js";
import { focusRing, gradient } from "@/lib/ui.js";
import { Label } from "@/components/ui";

const TONES = {
  indigo: { icon: gradient.brand, focus: "focus-within:border-indigo-500 focus-within:ring-indigo-500/25" },
  emerald: { icon: gradient.emerald, focus: "focus-within:border-emerald-500 focus-within:ring-emerald-500/25" },
  purple: { icon: gradient.primary, focus: "focus-within:border-purple-500 focus-within:ring-purple-500/25" },
  orange: { icon: gradient.amber, focus: "focus-within:border-orange-500 focus-within:ring-orange-500/25" },
  rose: {
    icon: gradient.danger,
    focus: "focus-within:border-rose-500 focus-within:ring-rose-500/25",
    chip: "bg-gradient-to-r from-rose-500 to-red-600 border-rose-500 shadow-rose-500/20",
  },
  teal: {
    icon: gradient.teal,
    focus: "focus-within:border-teal-500 focus-within:ring-teal-500/25",
    chip: "bg-gradient-to-r from-teal-500 to-emerald-600 border-teal-500 shadow-teal-500/20",
  },
  violet: { icon: gradient.primary, focus: "focus-within:border-violet-500 focus-within:ring-violet-500/25" },
  amber: { icon: gradient.amber, focus: "focus-within:border-amber-500 focus-within:ring-amber-500/25" },
};

const INPUT = "w-full bg-transparent outline-none text-base sm:text-sm font-medium text-foreground";
const DATE_INPUT = "focus:outline-none [color-scheme:light] dark:[color-scheme:dark]";

/**
 * A labeled paper setting with an icon in front. `aside` sits opposite the label
 * and `children` go below the input.
 */
export default function PaperField({
  id,
  label,
  icon: Icon,
  tone,
  type = "text",
  isWide = false,
  aside,
  children,
  ...inputProps
}) {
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
          TONES[tone].focus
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
          />
        ) : (
          <input
            id={id}
            name={id}
            type={type}
            className={cn(INPUT, "min-h-11", isDateOrTime ? DATE_INPUT : "placeholder:text-subtle-foreground")}
            {...inputProps}
          />
        )}
      </div>
      {children}
    </div>
  );
}

/** One-click values under a field. */
export function PresetChips({ presets, value, tone, onSelect, ...props }) {
  return (
    <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 mt-2" {...props}>
      {presets.map((preset) => (
        <button
          key={preset.value}
          type="button"
          onClick={() => onSelect(preset.value)}
          className={cn(
            "text-xs px-2.5 py-1.5 rounded-xl border transition cursor-pointer text-center font-medium min-h-11 sm:min-h-9 inline-flex items-center justify-center",
            focusRing,
            value === preset.value
              ? cn("text-white font-semibold shadow-sm", TONES[tone].chip)
              : "bg-btn-secondary border-border text-secondary-foreground hover:text-foreground hover:bg-surface-elevated"
          )}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}

/** Fills a field with the value worked out from the question blocks. */
export function AutoFillButton({ icon: Icon, className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 px-2 rounded-xl items-center gap-1 text-xs font-semibold hover:underline cursor-pointer",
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
