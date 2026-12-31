import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";

export default function DashboardSectionCard({
  title,
  subtitle,
  icon: Icon,
  actions,
  children,
  className,
  headerClassName,
  bodyClassName = "p-4 sm:p-6 lg:p-8",
}) {
  return (
    <div className={cn(card, "overflow-hidden mb-8 sm:mb-10", className)}>
      <div className={cn(cardHeader, headerClassName)}>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          <div className="flex items-center gap-3">
            {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <div>
              <h2 className="text-lg font-semibold text-foreground text-balance">
                {title}
              </h2>
              {subtitle && (
                <p className="text-sm text-muted-foreground mt-0.5 text-pretty">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
