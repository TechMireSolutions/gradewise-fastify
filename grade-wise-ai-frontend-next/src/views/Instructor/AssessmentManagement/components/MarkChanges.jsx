import { formatDateTime } from "@/utils/formatDate.js";
import { formatScore } from "@/utils/questionResult.js";

/** Who changed the mark of an answer, when and why, newest first. For staff only. */
export default function MarkChanges({ changes, number }) {
  if (changes.length === 0) return null;
  return (
    <section className="mt-4 rounded-lg border border-border bg-card p-4" aria-label={`Mark changes of question ${number}`}>
      <h5 className="mb-2 text-xs font-semibold text-muted-foreground">Changed by hand</h5>
      <ul className="space-y-2">
        {changes.map(({ score, previousScore, reason, changedAt, changedBy }) => (
          <li key={changedAt} className="text-sm text-secondary-foreground">
            <p className="tabular-nums">
              {previousScore === null ? "Not marked" : formatScore(previousScore)} to {formatScore(score)}, by{" "}
              <bdi>{changedBy ?? "a deleted user"}</bdi>, {formatDateTime(changedAt)}
            </p>
            {reason && (
              <p className="mt-0.5 whitespace-pre-wrap break-words text-muted-foreground" dir="auto">
                {reason}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
