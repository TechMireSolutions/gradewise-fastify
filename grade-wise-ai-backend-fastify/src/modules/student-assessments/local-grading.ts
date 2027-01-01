/** Grading that needs no AI: exact matches, true/false and matching pairs. */
import type { GeneratedQuestion, MarkingCriterion, RubricBreakdown, RubricCriterionResult } from "../../db/schema.js";
import { roundScore } from "../../utils/scores.js";
import { criterionName, getCriteria, givesMarksPerPair, needsExactWord, splitMarks } from "../assessments/marking.js";
import { findQuestionType } from "../assessments/question-types/index.js";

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

  return findQuestionType(question.questionType)?.isRight?.(question.correctAnswer, studentAnswer) ?? false;
}

// ─── Two-pass grading ───────────────────────────────────────────────────────

export interface GradedAnswer {
  score: number;
  /** null when the AI grader was unavailable and the answer awaits regrading. */
  isCorrect: boolean | null;
  rubricBreakdown: RubricBreakdown | null;
}

export function isOpenEndedQuestion(
  question: Pick<GeneratedQuestion, "questionType" | "marking">
): boolean {
  return findQuestionType(question.questionType)?.isWritten === true && !needsExactWord(question);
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
  const type = findQuestionType(question.questionType);
  const maxPoints = positiveScore(question);
  const isCorrect = evaluateAnswer(question, answer);
  const negativeMarks = Number(question.negativeMarks ?? 0);
  const penalty = Number.isFinite(negativeMarks) ? Math.abs(negativeMarks) : 0;
  if (givesMarksPerPair(question) && !isCorrect) {
    const pairs = type?.countRight?.(question.correctAnswer, answer);
    const score = !pairs ? 0 : pairs.right > 0 ? roundScore((maxPoints * pairs.right) / pairs.total) : -penalty;
    return { score, isCorrect, rubricBreakdown: null };
  }
  // An unreadable key is our fault, never the student's.
  const keyIsReadable = type?.isKeyReadable?.(question.correctAnswer) ?? true;
  const score = isCorrect ? maxPoints : answer.trim() && keyIsReadable ? -penalty : 0;
  return { score, isCorrect, rubricBreakdown: isCorrect ? fullCriteria(question, maxPoints) : null };
}
