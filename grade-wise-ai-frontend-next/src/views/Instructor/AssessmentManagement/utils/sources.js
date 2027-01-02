import { DROP_REASONS, SOURCE_KINDS } from "../../../../config/sourceKinds.js";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** The state of a source, for its badge. */
export function describeStatus({ status, progress }) {
  switch (status) {
    case "ready":
      return { label: "Ready", variant: "success" };
    case "failed":
      return { label: "Not read", variant: "warning" };
    case "reading":
      return { label: progress > 0 ? `Reading ${progress}%` : "Reading", variant: "info" };
    default:
      return { label: "Waiting", variant: "neutral" };
  }
}

/** What kind of source it is, and how long a recording is. Empty while that is not known. */
export function describeKind({ kind, minutes }) {
  const label = SOURCE_KINDS[kind] ?? "";
  return [label && label[0].toUpperCase() + label.slice(1), minutes > 0 && plural(minutes, "minute")].filter(Boolean).join(" · ");
}

/** Who left a part out or brought it back, and why. Null for a part that was never in doubt. */
export function describePart({ reason, is_used: isUsed, is_chosen: isChosen }) {
  if (isChosen) return isUsed ? "Brought back by you" : "Left out by you";
  return isUsed ? null : (DROP_REASONS[reason] ?? "Left out");
}

/** The links of an assessment, each with its source. Links saved before sources were stored have none. */
export function matchSources(links, sources) {
  const byUrl = new Map(sources.map((source) => [source.url, source]));
  return [...new Set(links)].map((url) => ({ url, source: byUrl.get(url) ?? null }));
}
