/** Grading that needs no AI: exact matches, true/false and matching pairs. */
import type { GeneratedQuestion, RubricBreakdown } from "../../db/schema.js";
import { parseTrueFalse } from "../assessments/true-false.js";

/**
 * Normalizes matching question pairs from stringified JSON into array of [left, right] tuples.
 * Supports array of tuples, array of objects, or single object map.
 */
export function normalizeMatchPairs(value: string): Array<[string, string]> | null {
  if (!value || typeof value !== "string") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }

  const pairs: Array<[string, string]> = [];
  const push = (left: unknown, right: unknown) => {
    const l = String(left ?? "").trim().toLowerCase();
    const r = String(right ?? "").trim().toLowerCase();
    if (l && r) pairs.push([l, r]);
  };

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (Array.isArray(item)) {
        if (item.length >= 2) push(item[0], item[1]);
      } else if (item && typeof item === "object") {
        const entries = Object.entries(item as Record<string, unknown>);
        const first = entries[0];
        if (first) push(first[0], first[1]);
      }
    }
  } else if (parsed && typeof parsed === "object") {
    for (const [left, right] of Object.entries(parsed as Record<string, unknown>)) {
      push(left, right);
    }
  }

  return pairs.length > 0 ? pairs : null;
}

/**
 * Pass 1 (0 LLM tokens): evaluates whether a given student answer matches the
 * correct answer. Handles exact matching, matching question JSON maps, and
 * multilingual true/false synonyms.
 */
export function evaluateAnswer(
  question: Pick<GeneratedQuestion, "questionType" | "correctAnswer">,
  studentAnswer: string
): boolean {
  if (!studentAnswer || !question.correctAnswer) return false;

  const correct = question.correctAnswer.trim().toLowerCase();
  const given = studentAnswer.trim().toLowerCase();

  if (correct === given) return true;

  if (question.questionType === "matching") {
    const correctPairs = normalizeMatchPairs(question.correctAnswer);
    const givenPairs = normalizeMatchPairs(studentAnswer);
    if (!correctPairs || !givenPairs) return false;

    const correctMap = new Map(correctPairs);
    const givenMap = new Map(givenPairs);
    if (correctMap.size === 0 || givenMap.size === 0) return false;

    for (const [left, right] of correctMap) {
      if (givenMap.get(left) !== right) return false;
    }
    return true;
  }

  if (question.questionType === "true_false") {
    const expected = parseTrueFalse(question.correctAnswer);
    return expected !== null && expected === parseTrueFalse(studentAnswer);
  }

  return false;
}

// ─── Two-pass grading ───────────────────────────────────────────────────────

/** Types that may need rubric-based semantic grading after the exact-match pass. */
const OPEN_ENDED_QUESTION_TYPES = new Set([
  "short_answer",
  "fill_in_the_blank",
  "essay",
]);

export interface GradedAnswer {
  score: number;
  /** null when the AI grader was unavailable and the answer awaits regrading. */
  isCorrect: boolean | null;
  rubricBreakdown: RubricBreakdown | null;
}

export function isOpenEndedQuestion(
  question: Pick<GeneratedQuestion, "questionType">
): boolean {
  return OPEN_ENDED_QUESTION_TYPES.has(question.questionType);
}

export function positiveScore(question: Pick<GeneratedQuestion, "positiveMarks">): number {
  const value = Number(question.positiveMarks ?? 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * Deterministic score for an answer using the existing exact-match rules.
 * Objective and legacy exact-match questions never touch the LLM.
 */
export function deterministicGrade(
  question: Pick<
    GeneratedQuestion,
    "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks"
  >,
  answer: string
): GradedAnswer {
  const maxPoints = positiveScore(question);
  const isCorrect = evaluateAnswer(question, answer);
  const negativeMarks = Number(question.negativeMarks ?? 0);
  const penalty = Number.isFinite(negativeMarks) ? Math.abs(negativeMarks) : 0;
  // A True/False key we cannot interpret is our fault, never the student's.
  const keyIsUnreadable =
    question.questionType === "true_false" && parseTrueFalse(question.correctAnswer) === null;
  const score = isCorrect ? maxPoints : answer.trim() && !keyIsUnreadable ? -penalty : 0;
  return { score, isCorrect, rubricBreakdown: null };
}
