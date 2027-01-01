/** Answers of several parts are stored as JSON. */
function parseJson(value) {
  try {
    return typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return null;
  }
}

/** The parts of a list, trimmed, or null when it is no list. */
export function parseTextList(value) {
  const parsed = parseJson(value);
  return Array.isArray(parsed) ? parsed.map((part) => String(part ?? "").trim()) : null;
}

/** From each item to its group, without the items that are in none. */
export function parseSorting(value) {
  const parsed = parseJson(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return Object.fromEntries(Object.entries(parsed).filter(([, group]) => group).map(([item, group]) => [item, String(group)]));
}

/** As the server compares texts: capital letters and spaces do not matter. */
export const toComparable = (text) => String(text).trim().replace(/\s+/g, " ").toLowerCase();

/** The setting that types with partial marks share. `words` are what a teacher reads about it. */
export const getPartialMarking = ({ yes, no, yesHint, noHint, yesSummary, noSummary, penaltyHint }) => ({
  setting: "partial",
  default: true,
  choice: { label: "Marks", yes, no, yesHint, noHint },
  summarize: (isYes) => (isYes ? yesSummary : noSummary),
  getPenaltyHint: ({ marking }) => (marking?.partial ? penaltyHint : null),
});

/** What students read about it. `part`, `penalty` and `all` are texts of `markingRules.js`. */
export const getPartialNotes = (rule, penalty, { part, partPenalty, all }) =>
  rule.marking?.partial ? [part, ...(penalty > 0 ? [partPenalty] : [])] : [all];
