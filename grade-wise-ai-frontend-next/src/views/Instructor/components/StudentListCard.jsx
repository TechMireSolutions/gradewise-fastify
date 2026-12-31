import { cn } from "@/lib/cn.js";
import { card, cardHeader, focusRing } from "@/lib/ui.js";
import { ErrorState, StatusBadge } from "@/components/ui/index.js";
import { formatDate } from "@/utils/formatDate.js";
import { FaEnvelope, FaTrash, FaUsers } from "react-icons/fa";

function StudentRow({ student, date, extra, onRemove }) {
  const name = student.name || "Student";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 [content-visibility:auto] [contain-intrinsic-size:1px_62px]">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 font-semibold text-sm">
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{name}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
            <FaEnvelope className="shrink-0 text-[10px]" aria-hidden="true" />
            <span className="truncate">{student.email || ""}</span>
          </p>
        </div>
      </div>

      <div className={cn("flex flex-wrap items-center gap-3", onRemove && "w-full sm:w-auto justify-between sm:justify-end")}>
        {extra}
        {date && <span className="text-xs text-muted-foreground tabular-nums">{formatDate(date)}</span>}
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(student)}
            title="Remove from assessment"
            aria-label={`Remove ${name}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 min-h-11 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-500/20 transition cursor-pointer",
              focusRing
            )}
          >
            <FaTrash className="text-[10px]" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Titled card listing students. `message` replaces the list while loading or when it is empty,
 * `error` replaces both with a retry, `dateKey` is the student field shown on the right,
 * `renderExtra(student)` adds to the row, and children sit above the list.
 */
export default function StudentListCard({ title, countLabel, students, message, error, onRetry, dateKey, renderExtra, onRemove, children }) {
  return (
    <div className={cn(card, "shadow-2xl overflow-hidden mt-6")}>
      <div className={cardHeader}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FaUsers className="text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">{title}</h2>
          </div>
          <StatusBadge variant="info">
            <span>
              {students.length} {countLabel}
            </span>
          </StatusBadge>
        </div>
      </div>

      <div className="p-6 space-y-4">
        {children}
        {error ? (
          <ErrorState title="Could not load students" message={error} onRetry={onRetry} className="border-0 shadow-none" />
        ) : message ? (
          <p className="text-sm text-muted-foreground text-center py-6">{message}</p>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-input/50">
            {students.filter(Boolean).map((student, idx) => (
              <StudentRow
                key={student.id ?? idx}
                student={student}
                date={student[dateKey]}
                extra={renderExtra?.(student)}
                onRemove={onRemove}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
