import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";

export function AnalyticsCard({ icon: Icon, iconClassName, title, badge, description, children }) {
  return (
    <div className={cn(card, "@container p-5 sm:p-8")}>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Icon className={iconClassName} aria-hidden="true" />
          {title}
        </h2>
        {badge}
      </div>
      <p className="text-xs text-muted-foreground mb-6 leading-relaxed">{description}</p>
      {children}
    </div>
  );
}

/** "done / total" with a bar. A small non-zero rate still shows a visible sliver. */
export function RatioBar({ label, done, total, rate, barClassName }) {
  const width = total > 0 && rate > 0 ? Math.min(100, Math.max(4, rate)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs font-medium text-secondary-foreground mb-1.5">
        <span>{label}</span>
        <span className="font-semibold text-foreground">
          {done} / {total}
        </span>
      </div>
      <div className="w-full h-3 rounded-full bg-input border border-border overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", barClassName)}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

export function FigureTile({ icon: Icon, iconClassName, value, label, labelClassName }) {
  return (
    <div className={cn("bg-input rounded-lg border border-border text-center", Icon ? "p-4" : "p-3.5")}>
      {Icon && <Icon className={cn("w-6 h-6 mx-auto mb-2", iconClassName)} aria-hidden="true" />}
      <span className={cn("font-semibold text-foreground block", Icon ? "text-2xl" : "text-xl")}>{value}</span>
      <span className={cn("text-xs font-medium", labelClassName)}>{label}</span>
    </div>
  );
}
