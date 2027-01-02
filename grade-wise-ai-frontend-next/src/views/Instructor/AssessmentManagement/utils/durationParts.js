/** A time in seconds, as the form keeps it, and the minutes and seconds that people type. No React here. */

const isBlank = (value) => String(value ?? "").trim() === "";

/** `{ minutes, seconds }` as the text of two inputs. Both are empty when there is no time. */
export function toDurationParts(totalSeconds) {
  const total = Number(totalSeconds);
  if (isBlank(totalSeconds) || Number.isNaN(total)) return { minutes: "", seconds: "" };
  return { minutes: String(Math.trunc(total / 60)), seconds: String(Math.round((total % 60) * 100) / 100) };
}

/** The seconds as text, or "" when both inputs are empty. An empty one counts as 0. */
export function fromDurationParts({ minutes, seconds }) {
  if (isBlank(minutes) && isBlank(seconds)) return "";
  return String(Math.round((Number(minutes) * 60 + Number(seconds)) * 100) / 100);
}
