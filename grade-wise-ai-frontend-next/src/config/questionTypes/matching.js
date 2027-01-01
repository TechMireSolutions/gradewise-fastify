import { ASSESSMENT_LIMITS as LIMITS } from "../assessmentRules.js";

/** Answers are stored as JSON: a list of pairs, or an object from each left item to its match. */
function parsePairs(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object") return [];
    const pairs = Array.isArray(parsed) ? parsed : Object.entries(parsed);
    return pairs.filter((pair) => Array.isArray(pair) && pair.length === 2);
  } catch {
    return [];
  }
}

const toComparablePairs = (value) =>
  new Map(parsePairs(value).map((pair) => pair.map((text) => String(text).trim().toLowerCase())));

export const matching = {
  settingsName: "matching",
  label: "Matching",
  shortLabel: "Match",
  description: "1-to-1 column pairing exercises",
  barClass: "bg-series-5",
  defaults: { count: 2, seconds: 90, marks: 2 },
  suggestions: [
    "Match terms with their definitions.",
    "Match causes with their effects.",
    "Keep all items in a question on one topic.",
  ],
  /** Both columns are equally long, so one number sets them both. */
  size: {
    fields: { leftCount: "num_first_side", rightCount: "num_second_side" },
    inputId: "left-count",
    label: "Matching Pairs (Left ↔ Right)",
    hint: "Equal items on both sides (1-to-1 pairs) — each left item matches one right item.",
    min: LIMITS.MIN_PAIRS,
    max: LIMITS.MAX_PAIRS,
    default: 4,
  },
  marking: {
    setting: "perPair",
    default: true,
    choice: {
      label: "Marks for matching",
      yes: "For each correct pair",
      no: "All or nothing",
      yesHint: "3 of 4 pairs correct gives three quarters of the marks.",
      noHint: "One wrong pair loses all the marks.",
    },
    summarize: (isYes) => (isYes ? "Marks for each correct pair" : "All pairs must be correct"),
    getPenaltyHint: (marking) =>
      marking?.perPair ? "Taken only when no pair is correct. Use 0 for no penalty." : null,
  },
  getNotes: (marking, penalty, text) => {
    if (!marking?.perPair) return [text.allPairs];
    return penalty > 0 ? [text.perPair, text.perPairPenalty] : [text.perPair];
  },
  paper: "columns",

  /** An empty list or object is what stays after every line is removed. */
  isAnswered: (answer) => {
    try {
      const parsed = JSON.parse(answer);
      return !parsed || typeof parsed !== "object" || Object.keys(parsed).length > 0;
    } catch {
      return true;
    }
  },
  toReadable: (answer) => parsePairs(answer).map((pair) => pair.join(" - ")).join("\n") || null,
  /** Its options are its stored columns, which the answers already show. */
  hidesOptions: true,
  countRight: (correctAnswer, studentAnswer) => {
    const correct = toComparablePairs(correctAnswer);
    const given = toComparablePairs(studentAnswer);
    if (correct.size === 0 || given.size === 0) return null;
    return { right: [...correct].filter(([left, match]) => given.get(left) === match).length, total: correct.size };
  },
};
