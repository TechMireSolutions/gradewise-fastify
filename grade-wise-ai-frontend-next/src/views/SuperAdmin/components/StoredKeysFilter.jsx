import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { providerLabels, providerTheme } from "../constants/superAdminConstants.js";

/** Provider buttons that narrow the stored keys. `selected` is a provider or "all". */
export default function StoredKeysFilter({ keys, providers, selected, onSelect }) {
  return (
    <div className="px-6 py-3 border-b border-border bg-surface-elevated/30 flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground font-semibold me-1">Filter:</span>
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={cn(
          "px-3.5 py-2 rounded-xl text-xs font-medium transition duration-150 min-h-[44px] cursor-pointer",
          selected === "all"
            ? "bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-semibold"
            : "bg-btn-secondary text-muted-foreground hover:text-foreground",
          focusRing
        )}
      >
        All ({keys.length})
      </button>
      {providers.map((p) => {
        const count = keys.filter((key) => key.provider === p).length;
        const t = providerTheme[p];
        const isSelected = selected === p;
        return (
          <button
            key={p}
            type="button"
            onClick={() => onSelect(p)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition duration-150 min-h-[44px] cursor-pointer",
              isSelected
                ? `${t.badge} shadow-sm font-semibold`
                : "bg-btn-secondary text-muted-foreground hover:text-foreground border border-transparent",
              focusRing
            )}
          >
            <span className={cn("w-1.5 h-1.5 rounded-full", t.dot)} />
            <span>{providerLabels[p]}</span>
            <span className="text-xs opacity-80">({count})</span>
          </button>
        );
      })}
    </div>
  );
}
