import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

const COLUMNS = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
  5: "sm:grid-cols-2 lg:grid-cols-5",
};

/** Links to the pages someone opens most. `actions` is `[{ title, description, icon, link }]`. */
export default function DashboardQuickActions({ actions = [], columns = 5, className }) {
  return (
    <div className={cn("grid gap-3", COLUMNS[columns] ?? COLUMNS[5], className)}>
      {actions.map(({ title, description, icon: Icon, link }) => (
        <Link
          key={link}
          href={link}
          className={cn(
            "flex items-start gap-3 rounded-lg border border-border p-4 transition-colors duration-150 hover:border-border-strong hover:bg-btn-secondary",
            focusRing
          )}
        >
          <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <span className="block text-sm font-medium text-foreground">{title}</span>
            {description && (
              <span className="mt-1 block text-sm text-muted-foreground text-pretty">{description}</span>
            )}
          </span>
        </Link>
      ))}
    </div>
  );
}
