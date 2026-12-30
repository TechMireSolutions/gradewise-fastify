import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import { FaCheck, FaCopy, FaFlask, FaTrash } from "react-icons/fa";
import TestResultBadge from "./TestResultBadge.jsx";

/** Pieces of one stored key, shared by the desktop row and the mobile card. */

export function ProviderBadge({ storedKey }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap",
        storedKey.theme.badge
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", storedKey.theme.dot)} aria-hidden="true" />
      {storedKey.providerLabel}
    </span>
  );
}

export function KeyStatus({ status }) {
  return status ? (
    <TestResultBadge r={status} />
  ) : (
    <span className="text-xs text-muted-foreground italic">Untested</span>
  );
}

export function CopyButton({ storedKey, copied, onCopy }) {
  return (
    <button
      type="button"
      onClick={() => onCopy(storedKey.snippet)}
      title="Copy snippet"
      aria-label={`Copy ${storedKey.providerLabel} key snippet`}
      className={cn(
        "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer shrink-0",
        focusRing
      )}
    >
      {copied ? (
        <FaCheck className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        <FaCopy className="w-3 h-3" aria-hidden="true" />
      )}
    </button>
  );
}

function BusyDot({ className }) {
  return <span className={cn("w-2 h-2 rounded-full animate-pulse", className)} aria-hidden="true" />;
}

/** Test and Delete buttons. The parent decides whether they sit in a row or a grid. */
export function KeyActions({ storedKey, isDeleting, onTest, onDelete }) {
  const isTesting = storedKey.testStatus?.state === "testing";
  const keyName = `${storedKey.providerLabel} key ${storedKey.index + 1}`;

  return (
    <>
      <button
        type="button"
        onClick={onTest}
        disabled={isTesting}
        aria-label={`Test ${keyName}`}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/25 rounded-xl text-xs font-medium transition duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] cursor-pointer justify-center",
          focusRing
        )}
      >
        {isTesting ? (
          <>
            <BusyDot className="bg-indigo-500 dark:bg-indigo-400" /> Testing
          </>
        ) : (
          <>
            <FaFlask className="w-3 h-3" aria-hidden="true" /> Test
          </>
        )}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={isDeleting}
        aria-label={`Delete ${keyName}`}
        className={cn(btn.danger, "text-xs px-3 py-2 min-h-11 justify-center")}
      >
        {isDeleting ? (
          <>
            <BusyDot className="bg-red-500 dark:bg-red-400" /> Deleting
          </>
        ) : (
          <>
            <FaTrash className="w-3 h-3" aria-hidden="true" /> Delete
          </>
        )}
      </button>
    </>
  );
}
