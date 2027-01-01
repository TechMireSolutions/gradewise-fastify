import { ASSESSMENT_LIMITS } from "../../../../config/assessmentRules.js";
import { createBlockForType, getTypeMeta } from "./questionBlockTypes.js";

/** How many questions linked content supports, and of which types. No React and no AI here. */

const { MAX_QUESTIONS } = ASSESSMENT_LIMITS;
const SIGNALS = ["parts", "terms", "facts", "reasons"];

/** With at least this many usable parts, this many questions. More than 30 is rarely a comfortable exam. */
const RECOMMENDED = [
  [200, 30],
  [80, 25],
  [40, 20],
  [20, 15],
  [10, 10],
];

/** 0.5 when a signal is absent, up to 2 when most parts have it. */
const strength = (count, parts) => 0.5 + Math.min(1.5, (1.5 * count) / Math.max(1, parts));

/** The share of each type, the fewest questions worth a block, and the most the content allows. */
const TYPES = [
  { type: "multiple_choice", weight: () => 40, min: 1 },
  { type: "true_false", weight: ({ facts, parts }) => 15 * strength(facts, parts), min: 2 },
  { type: "fill_in_the_blank", weight: ({ terms, parts }) => 12 * strength(terms, parts), min: 2 },
  { type: "short_answer", weight: ({ reasons, parts }) => 15 * strength(reasons, parts), min: 2 },
  {
    type: "matching",
    weight: ({ terms, parts }) => 6 * strength(terms, parts),
    min: 1,
    // Every pair of a matching question needs its own term.
    max: ({ terms }) => Math.floor(terms / getTypeMeta("matching").size.default),
  },
];

const maxOf = ({ max }, analysis) => Math.min(MAX_QUESTIONS, max?.(analysis) ?? MAX_QUESTIONS);

/** The sum of what the links' checks found, or null when none of them was analysed. */
export function combineAnalyses(results) {
  const analyses = results.flatMap((result) => (result?.ok && result.analysis ? [result.analysis] : []));
  if (analyses.length === 0) return null;
  return Object.fromEntries(SIGNALS.map((key) => [key, analyses.reduce((sum, one) => sum + (one[key] ?? 0), 0)]));
}

/** The most questions that can each have their own part of the content. */
export const getMaxTotal = (analysis) =>
  Math.min(analysis.parts, TYPES.reduce((sum, type) => sum + maxOf(type, analysis), 0));

export const getRecommendedTotal = (analysis) =>
  RECOMMENDED.find(([parts]) => analysis.parts >= parts)?.[1] ?? analysis.parts;

/** Divides `total` over the types. The counts always add up to it, up to the most that is supported. */
export function suggestCounts(total, analysis) {
  let active = TYPES.filter((type) => maxOf(type, analysis) >= type.min);
  for (;;) {
    const counts = Object.fromEntries(TYPES.map(({ type }) => [type, 0]));
    for (let i = 0; i < Math.min(total, getMaxTotal(analysis)); i++) {
      const open = active.filter((type) => counts[type.type] < maxOf(type, analysis));
      const next = open.reduce((best, type) => {
        const load = (one) => (counts[one.type] + 0.5) / one.weight(analysis);
        return load(type) < load(best) ? type : best;
      });
      counts[next.type] += 1;
    }
    // One lone question is not worth a block of its own. The rarest type goes first.
    const tooFew = active.filter(({ type, min }) => type !== "multiple_choice" && counts[type] < min);
    if (tooFew.length === 0) return counts;
    const rarest = tooFew.reduce((a, b) => (b.weight(analysis) < a.weight(analysis) ? b : a));
    active = active.filter((type) => type !== rarest);
  }
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** Why a type got its number, in a few words. */
export function explainType(type, analysis) {
  const terms = plural(analysis.terms, "explained term", "explained terms");
  switch (type) {
    case "true_false":
      return `${plural(analysis.facts, "sentence", "sentences")} with numbers or dates`;
    case "fill_in_the_blank":
      return terms;
    case "short_answer":
      return `${plural(analysis.reasons, "sentence", "sentences")} about causes or results`;
    case "matching":
      return analysis.terms < getTypeMeta("matching").size.default ? `${terms}, too few to match` : terms;
    default:
      return "Suits most content";
  }
}

/** New question blocks with the chosen numbers and each type's usual settings. */
export const buildSuggestedBlocks = (counts) =>
  Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => ({ ...createBlockForType(type), questionCount: count }));
