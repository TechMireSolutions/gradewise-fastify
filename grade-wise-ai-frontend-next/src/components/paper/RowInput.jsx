import { cn } from "@/lib/cn.js";
import { examInputSmall, focusRing } from "@/lib/ui.js";

/** The text of one item in a row of the paper editor. `label` is also its placeholder. */
export default function RowInput({ label, value, onChange, isRtl }) {
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      dir={isRtl ? "rtl" : "ltr"}
      className={cn(
        "min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-hidden focus:border-primary",
        focusRing,
        examInputSmall
      )}
    />
  );
}
