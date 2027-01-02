import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

export const CONTROL_TONES = {
  neutral: "text-secondary-foreground hover:text-foreground hover:bg-input",
  primary: "text-primary hover:bg-primary/10",
  danger: "text-red-700 dark:text-red-400 hover:bg-red-500/10",
};

export const CONTROL_LOOK =
  "flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-30";

/** An icon button of a question block or a passage. */
export default function BlockControl({ icon: Icon, label, tone = CONTROL_TONES.neutral, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(CONTROL_LOOK, tone, focusRing)}
      {...props}
    >
      <Icon className="text-base" aria-hidden="true" />
    </button>
  );
}
