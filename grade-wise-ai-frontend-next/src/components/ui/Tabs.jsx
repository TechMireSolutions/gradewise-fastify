import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { moveFocusWithArrows } from "@/utils/arrowKeys.js";

/** `tabs` is `[{ value, label, icon }]`. Show the chosen one's content in a `TabPanel` with the same `id`. */
export function TabList({ id, label, tabs, value, onChange, className }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={(event) => moveFocusWithArrows(event, "tab", { activate: true })}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {tabs.map(({ value: tab, label: text, icon: Icon }) => {
        const selected = tab === value;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`${id}-tab-${tab}`}
            aria-selected={selected}
            aria-controls={selected ? `${id}-panel` : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab)}
            className={cn(
              "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 sm:flex-none",
              focusRing,
              selected
                ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                : "border border-border bg-btn-secondary text-secondary-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            {Icon && <Icon className="text-sm" aria-hidden="true" />}
            <span>{text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id, value, children, className }) {
  return (
    <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${value}`} className={className}>
      {children}
    </div>
  );
}
