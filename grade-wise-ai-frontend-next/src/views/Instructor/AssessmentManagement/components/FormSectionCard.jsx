import { cn } from "@/lib/cn.js";
import { card, iconBadge } from "@/lib/ui.js";

/**
 * A part of the assessment form: a card with an icon, a heading and a line about it. With a `focusId` it can take the
 * focus from script. `actions` go beside the heading, or below it on a phone. `padding` is that of the content.
 */
export default function FormSectionCard({ id, focusId, icon: Icon, title, description, actions, padding = "p-4 sm:p-6", children }) {
  return (
    <section id={focusId} tabIndex={focusId && -1} aria-labelledby={id} className={cn(card, "@container", "overflow-hidden")}>
      <div className="flex flex-col gap-3 border-b border-border bg-input px-4 py-4 @lg:flex-row @lg:items-center @lg:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <div className={iconBadge}>
            <Icon className="text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 id={id} className="text-xl font-semibold text-foreground text-balance">
              {title}
            </h2>
            <p className="text-xs text-muted-foreground text-pretty">{description}</p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("space-y-6", padding)}>{children}</div>
    </section>
  );
}
