import { describeActivity } from "@/utils/activity.js";
import { formatDateTime } from "@/utils/formatDate.js";

/** Entries of the activity log, newest first. */
export default function ActivityList({ entries }) {
  return (
    <ul className="divide-y divide-border">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-6">
          <p className="min-w-0 break-words text-secondary-foreground text-pretty" dir="auto">
            <span className="font-semibold text-foreground">{entry.actorName}</span> {describeActivity(entry)}
          </p>
          <time dateTime={entry.createdAt} className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {formatDateTime(entry.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
