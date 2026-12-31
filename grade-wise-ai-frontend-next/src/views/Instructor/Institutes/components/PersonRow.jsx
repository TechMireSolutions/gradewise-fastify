/** A person in a list of the institute: who they are, a status, and buttons as children. `leading` comes first in the row. */
export default function PersonRow({ leading, name, detail, note, badge, children }) {
  return (
    <div className="flex items-start gap-4 px-4 py-4 sm:px-6">
      {leading}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2">
            <bdi className="max-w-full truncate text-sm font-semibold text-foreground">{name}</bdi>
            {badge}
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{detail}</p>
          {note && <p className="mt-0.5 text-xs tabular-nums text-muted-foreground text-pretty">{note}</p>}
        </div>
        <div className="flex flex-wrap gap-2 empty:hidden">{children}</div>
      </div>
    </div>
  );
}
