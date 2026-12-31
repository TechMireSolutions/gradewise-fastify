import Button from "./Button.jsx";

/** Previous/Next controls with "Showing 1–50 of 120". Hidden when the list is empty. */
export default function Pagination({ page, pageSize, total, onPageChange, disabled = false, label = "Pagination" }) {
  if (total <= 0) return null;
  const pageCount = Math.ceil(total / pageSize);
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-6"
    >
      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        Showing {first}–{last} of {total}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1}>
            Previous
          </Button>
          <Button type="button" variant="secondary" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= pageCount}>
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}
