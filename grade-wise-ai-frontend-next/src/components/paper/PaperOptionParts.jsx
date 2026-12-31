import { gradient } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";

/** A titled group of paper settings. */
export function OptionGroup({ icon: Icon, title, children }) {
  return (
    <section className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <h3 className="flex items-center gap-2.5 text-base font-bold text-foreground sm:text-lg">
        <span className={cn("rounded-xl p-2 text-white shadow-sm", gradient.brand)}>
          <Icon aria-hidden="true" />
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function Toggle({ id, label, hint, checked, disabled = false, onChange }) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl border border-border bg-input/60 p-2.5 transition-colors",
        disabled ? "opacity-70" : "cursor-pointer hover:bg-surface-elevated"
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 shrink-0 accent-indigo-600"
      />
      <span className="text-sm font-medium text-foreground">
        {label}
        {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

/** Props that connect a field to the paper setting `name`. `paper` comes from `usePaperSettings`. */
export const getOptionProps = ({ settings, setField }, t) => ({
  select: (name, toValue = String) => ({
    id: name,
    label: t(name),
    value: settings[name],
    onChange: (event) => setField(name, toValue(event.target.value)),
  }),
  toggle: (name) => ({
    id: name,
    label: t(name),
    checked: settings[name],
    onChange: (checked) => setField(name, checked),
  }),
});
