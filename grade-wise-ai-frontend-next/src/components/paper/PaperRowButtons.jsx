import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaPlus, FaTrash } from "react-icons/fa";

/** Trash button at the end of an option or matching pair. */
export function RemoveRowButton({ label, title, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={title}
      className={cn(
        "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-xl text-muted-foreground hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer",
        focusRing
      )}
    >
      <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
    </button>
  );
}

export function AddRowButton({ onClick, className, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-btn-secondary hover:bg-surface-elevated text-xs font-semibold text-secondary-foreground hover:text-foreground transition-colors cursor-pointer",
        focusRing,
        className
      )}
    >
      <FaPlus className="w-3 h-3" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}
