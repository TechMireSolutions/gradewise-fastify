export function formatDate(date, options = {}) {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "—";

  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...options,
  });
}

export function formatDateTime(date) {
  return formatDate(date, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** An assessment's opening and closing times in a few words, or null when it has none. */
export function describeWindow({ opens_at: opensAt, closes_at: closesAt }) {
  const parts = [opensAt && `opens ${formatDateTime(opensAt)}`, closesAt && `closes ${formatDateTime(closesAt)}`].filter(Boolean);
  return parts.length > 0 ? parts.join(", ").replace(/^./, (letter) => letter.toUpperCase()) : null;
}

/** A date as `yyyy-mm-dd` in the reader's own time zone, for date inputs. */
export function toDateInputValue(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Formats total seconds into a compact human-readable duration. */
export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (seconds < 60) return `${seconds}s`;

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remSeconds = seconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return remSeconds > 0 ? `${minutes}m ${remSeconds}s` : `${minutes}m`;
}
