import { cva } from "class-variance-authority";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";

export const statusBadgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-xl border font-semibold whitespace-nowrap transition-colors duration-150",
  {
    variants: {
      variant: {
        success: statusTone.success,
        warning: statusTone.warning,
        info: statusTone.info,
        purple: statusTone.purple,
        sky: statusTone.sky,
        neutral: statusTone.neutral,
        danger: statusTone.danger,
      },
      size: {
        sm: "px-2 py-0.5 text-[11px]",
        md: "px-2.5 py-1 text-xs",
      },
    },
    defaultVariants: {
      variant: "neutral",
      size: "md",
    },
  }
);

export default function StatusBadge({
  children,
  label,
  variant = "neutral",
  size = "md",
  dot = false,
  className = "",
}) {
  return (
    <span className={cn(statusBadgeVariants({ variant, size }), className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />}
      {children ?? label}
    </span>
  );
}
