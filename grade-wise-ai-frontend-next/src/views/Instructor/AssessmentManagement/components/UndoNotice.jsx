import { FiRotateCcw, FiX } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { Button } from "@/components/ui/index.js";

/** Says what was just done, with a button to take it back. `undo` comes from `useUndo`. */
export default function UndoNotice({ undo }) {
  const pause = { onMouseEnter: () => undo.setIsPaused(true), onMouseLeave: () => undo.setIsPaused(false) };
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center lg:bottom-6">
      {undo.message && (
        <div
          {...pause}
          onFocus={() => undo.setIsPaused(true)}
          onBlur={() => undo.setIsPaused(false)}
          className="pointer-events-auto flex max-w-xl items-center gap-3 rounded-xl border border-toast-border bg-toast py-2 ps-4 pe-2 text-sm font-medium text-foreground shadow-2xl"
        >
          <p className="min-w-0 text-pretty">{undo.message}</p>
          <Button type="button" size="sm" variant="secondary" onClick={undo.undo} aria-keyshortcuts="Control+Z Meta+Z" className="shrink-0">
            <FiRotateCcw aria-hidden="true" />
            Undo
          </Button>
          <button
            type="button"
            onClick={undo.dismiss}
            aria-label="Dismiss message"
            className={cn("flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:text-foreground", focusRing)}
          >
            <FiX aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
