import { cn } from "@/lib/cn.js";
import { eyebrow, iconBadge, pageDesc, pageTitle } from "@/lib/ui.js";

/** Title block for every page inside the app. `badge` sits beside the title, `children` are the page's buttons. */
export default function PageHeader({ eyebrow: eyebrowText, title, description, icon: Icon, badge, children, className }) {
  return (
    <header className={cn("mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between", className)}>
      <div className="flex min-w-0 items-start gap-4">
        {Icon && (
          <span className={iconBadge} aria-hidden="true">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          {eyebrowText && <p className={eyebrow}>{eyebrowText}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={pageTitle}>{title}</h1>
            {badge}
          </div>
          {description && <p className={cn(pageDesc, "mt-1")}>{description}</p>}
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
