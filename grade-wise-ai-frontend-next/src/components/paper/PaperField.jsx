import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FormFieldError, Label } from "@/components/ui";
import { getErrorProps } from "@/components/ui/fieldProps.js";

const INPUT = "w-full bg-transparent outline-none text-base sm:text-sm font-medium text-foreground";
const DATE_INPUT = "focus:outline-none [color-scheme:light] dark:[color-scheme:dark]";

/**
 * A labeled paper setting with an icon in front. `aside` sits opposite the label.
 */
export default function PaperField({
  id,
  label,
  icon: Icon,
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
          "flex gap-3 bg-input p-3 rounded-lg border border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 transition-[border-color,box-shadow] duration-150",
          isTextarea ? "items-start" : "items-center min-h-[54px]",
          isWide && "sm:gap-4",
          error && "border-red-500"
        )}
      >
        <Icon className={cn("ms-1 size-4 shrink-0 text-muted-foreground", isTextarea && "mt-1")} aria-hidden="true" />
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
        "-my-3 inline-flex min-h-11 px-2 rounded-lg items-center gap-1 text-xs font-semibold hover:underline cursor-pointer",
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
