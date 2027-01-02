import { cn } from "@/lib/cn.js";
import { redPen } from "@/lib/ui.js";

/**
 * One line of a marked answer sheet: the mark in the margin, in red pen, and what it is for beside it.
 * `mark` is null while there is none to show. `children` are the line's buttons.
 */
export default function MarkedRow({ as: Component = "li", mark, title, source, note, isCurrent = false, children }) {
  return (
    <Component
      className={cn(
        "@container grid grid-cols-[4rem_1fr] [content-visibility:auto] [contain-intrinsic-size:1px_84px] sm:grid-cols-[5.5rem_1fr]",
        // The margin stays white: red on a tint is hard to read.
        isCurrent && "*:last:bg-primary/8"
      )}
    >
      <p className="flex items-center justify-end border-e border-margin/60 pe-3 sm:pe-4">
        {mark == null ? (
          <span className="text-muted-foreground">
            <span aria-hidden="true">—</span>
            <span className="sr-only">No mark</span>
          </span>
        ) : (
          <span className={cn(redPen, "text-xl sm:text-2xl")}>{mark}</span>
        )}
      </p>
      <div className="flex flex-col gap-3 py-4 pe-4 ps-4 @lg:flex-row @lg:items-center @lg:justify-between sm:pe-6 sm:ps-5">
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground break-words">
            <bdi>{title}</bdi>
          </h3>
          {source && <bdi className="block truncate text-sm text-muted-foreground">{source}</bdi>}
          {note && <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{note}</p>}
        </div>
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      </div>
    </Component>
  );
}
