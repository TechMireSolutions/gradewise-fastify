import { cn } from "@/lib/cn.js";
import { eyebrow, marginLine, pageDesc, pageTitle } from "@/lib/ui.js";

/**
 * Title block for every page inside the app, set against the red margin line of
 * an answer sheet. `badge` sits beside the title, `children` are the page's buttons.
 */
export default function PageHeader({ eyebrow: eyebrowText, title, description, badge, children, className }) {
  return (
    <header className={cn("mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between", className)}>
      <div className={cn("min-w-0", marginLine)}>
        {eyebrowText && <p className={eyebrow}>{eyebrowText}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className={pageTitle}>{title}</h1>
          {badge}
        </div>
        {description && <p className={cn(pageDesc, "mt-1")}>{description}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
