/** Grading that needs no AI: exact matches, true/false and matching pairs. */
import type { GeneratedQuestion, MarkingCriterion, RubricBreakdown, RubricCriterionResult } from "../../db/schema.js";
import { roundScore } from "../../utils/scores.js";
import { criterionName, getCriteria, givesMarksPerPair, needsExactWord, splitMarks } from "../assessments/marking.js";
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

/** How many pairs are right, and of how many. Null when the student matched nothing or the key is unreadable. */
function countPairs(correctAnswer: string, studentAnswer: string): { right: number; total: number } | null {
  const correct = new Map(normalizeMatchPairs(correctAnswer));
  const given = new Map(normalizeMatchPairs(studentAnswer));
  if (correct.size === 0 || given.size === 0) return null;
  const right = [...correct].filter(([left, match]) => given.get(left) === match).length;
  return { right, total: correct.size };
}

/** Typed characters can be stored in two ways, and words can have extra spaces between them. */
const toPlainWords = (text: string): string => text.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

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

  if (toPlainWords(question.correctAnswer) === toPlainWords(studentAnswer)) return true;

  if (question.questionType === "matching") {
    const pairs = countPairs(question.correctAnswer, studentAnswer);
    return pairs !== null && pairs.right === pairs.total;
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
  question: Pick<GeneratedQuestion, "questionType" | "marking">
): boolean {
  return OPEN_ENDED_QUESTION_TYPES.has(question.questionType) && !needsExactWord(question);
}

export function positiveScore(question: Pick<GeneratedQuestion, "positiveMarks">): number {
  const value = Number(question.positiveMarks ?? 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** Full marks for every criterion, for a short answer that repeats the model answer. */
function fullCriteria(question: Pick<GeneratedQuestion, "questionType" | "marking">, maxScore: number): RubricBreakdown | null {
  const criteria = getCriteria(question);
  if (criteria.length === 0) return null;
  return { awardedScore: maxScore, maxScore, criteria: toCriterionResults(criteria, splitMarks(criteria, maxScore), maxScore) };
}

/** What each criterion earned. `marks` are in the order of the criteria, and never more than a criterion's share. */
export function toCriterionResults(criteria: MarkingCriterion[], marks: number[], maxScore: number): RubricCriterionResult[] {
  const shares = splitMarks(criteria, maxScore);
  return criteria.map((criterion, index) => {
    const maxMarks = shares[index] ?? 0;
    const earned = roundScore(Math.max(0, Math.min(maxMarks, marks[index] ?? 0)));
    return {
      criterion: criterionName(criterion),
      ...(criterion.description && { description: criterion.description }),
      ...("key" in criterion && { key: criterion.key }),
      status: earned >= maxMarks ? "met" : earned > 0 ? "partial" : "missed",
      marks: earned,
      maxMarks,
    };
  });
}

/**
 * Deterministic score for an answer using the existing exact-match rules.
 * Objective and legacy exact-match questions never touch the LLM.
 */
export function deterministicGrade(
  question: Pick<
    GeneratedQuestion,
    "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks" | "marking"
  >,
  answer: string
): GradedAnswer {
  const maxPoints = positiveScore(question);
  const isCorrect = evaluateAnswer(question, answer);
  const negativeMarks = Number(question.negativeMarks ?? 0);
  const penalty = Number.isFinite(negativeMarks) ? Math.abs(negativeMarks) : 0;
  if (givesMarksPerPair(question) && !isCorrect) {
    const pairs = countPairs(question.correctAnswer, answer);
    const score = !pairs ? 0 : pairs.right > 0 ? roundScore((maxPoints * pairs.right) / pairs.total) : -penalty;
    return { score, isCorrect, rubricBreakdown: null };
  }
  // A True/False key we cannot interpret is our fault, never the student's.
  const keyIsUnreadable =
    question.questionType === "true_false" && parseTrueFalse(question.correctAnswer) === null;
  const score = isCorrect ? maxPoints : answer.trim() && !keyIsUnreadable ? -penalty : 0;
  return { score, isCorrect, rubricBreakdown: isCorrect ? fullCriteria(question, maxPoints) : null };
}
