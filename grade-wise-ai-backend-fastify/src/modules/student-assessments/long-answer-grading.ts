/**
 * Long answers are marked twice, and the mark is the average. How far the two marks are apart tells how
 * sure the AI is. What a model says about its own certainty tells much less.
 */
import { roundScore } from "../../utils/scores.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import {
  GRADING_SECURITY,
  gradeOpenEndedAnswers,
  type GradeOpenEndedOptions,
  type GradingItem,
  type GradingResult,
} from "./ai-grading.js";
import { toCriterionResults } from "./local-grading.js";

/** Answers marked at the same time, with two calls each. */
const CONCURRENCY = 3;
/** Marks that differ by more than this share of the marks are checked by a teacher. */
const MAX_DIFFERENCE = 0.2;

const LONG_ANSWER_SYSTEM_PROMPT = `You are an experienced examiner. You mark one long answer, given as JSON, using ONLY its criteria, its "rubricPoints" and the reference answer, which is an outline and not the only right answer.

${GRADING_SECURITY}

Rules:
- Read the whole answer before you give any mark. Other sound arguments, examples and orders are as good as those of the outline.
- Length, style and confidence earn nothing by themselves, unless a criterion asks for them. Something said twice counts once, and a wrong statement earns nothing.
- Use the whole range of marks. Half marks are allowed.
- An item with "criteria" gets "scores": one number for each criterion, in the same order, from 0 to that criterion's maxPoints. Judge each on its own. "rubricPoints" are then the facts to look for. It also gets "comments": one sentence for each criterion, in the same order, that names what in the answer earned the marks and what is missing.
- An item without "criteria" gets "score" instead: 0 to maxPoints.
- "feedback" is 1-2 sentences to the student with the most useful thing to improve.
- Write comments and feedback in the language of the question.
- Return ONLY strict JSON (no markdown, no extra text): {"results":[{"id":<id>,"scores":[<number>,...],"comments":["<string>",...],"feedback":"<string>"}]}, or with "score":<number> in place of "scores" and "comments" for an item without criteria.`;

const SETTINGS = {
  system: LONG_ANSWER_SYSTEM_PROMPT,
  // Two runs that are free to differ. Without that, they would only repeat each other's mistakes.
  temperature: 0.4,
  maxOutputTokens: 6_144,
};

/** One mark out of two. The words are those of the stricter run, because they explain what is missing. */
export function combineRuns({ maxPoints, criteria }: GradingItem, runs: [GradingResult, GradingResult]): GradingResult {
  const [low, high] = runs[0].score <= runs[1].score ? runs : [runs[1], runs[0]];
  const needsReview = high.score - low.score > maxPoints * MAX_DIFFERENCE + 0.005;
  const flag = needsReview && { needsReview };
  if (!criteria || !low.criteria || !high.criteria) {
    return { ...low, score: roundScore((low.score + high.score) / 2), ...flag };
  }
  const marks = low.criteria.map((result, i) => ((result.marks ?? 0) + (high.criteria?.[i]?.marks ?? 0)) / 2);
  const results = toCriterionResults(criteria, marks, maxPoints).map((result, i) => {
    const comment = low.criteria?.[i]?.comment;
    return comment ? { ...result, comment } : result;
  });
  return { ...low, score: roundScore(results.reduce((sum, { marks: earned = 0 }) => sum + earned, 0)), criteria: results, ...flag };
}

async function gradeTwice(item: GradingItem, options: GradeOpenEndedOptions): Promise<GradingResult | undefined> {
  const mark = async () => (await gradeOpenEndedAnswers([item], options, SETTINGS)).get(item.id);
  const [first, second] = await Promise.all([mark(), mark()]);
  if (first && second) return combineRuns(item, [first, second]);
  const only = first ?? second;
  return only && { ...only, needsReview: true };
}

/**
 * Never throws. Answers that are missing from the result were not marked: the AI failed twice, or the
 * marking of an answer could not start within `startWithinMs`.
 */
export async function gradeLongAnswers(
  items: GradingItem[],
  options: GradeOpenEndedOptions = {},
  startWithinMs = Infinity
): Promise<Map<number, GradingResult>> {
  const results = new Map<number, GradingResult>();
  const startBefore = Date.now() + startWithinMs;
  await runWithConcurrency(items, CONCURRENCY, async (item) => {
    if (Date.now() > startBefore) return;
    const result = await gradeTwice(item, options);
    if (result) results.set(item.id, result);
  });
  return results;
}
