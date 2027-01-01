/** Grading that needs no AI: everything but answers in the student's own words. */
import type { GeneratedQuestion, MarkingCriterion, RubricBreakdown, RubricCriterionResult } from "../../db/schema.js";
import { roundScore } from "../../utils/scores.js";
import { criterionName, getQuestionCriteria, givesPartMarks, needsExactWord, splitMarks } from "../assessments/marking.js";
import { findQuestionType } from "../assessments/question-types/index.js";
import { toPlainWords } from "../assessments/text-compare.js";

/**
 * Pass 1 (0 LLM tokens): evaluates whether a given student answer matches the
 * correct answer. Handles exact matching, matching question JSON maps, and
 * multilingual true/false synonyms.
 */
export function evaluateAnswer(
  question: Pick<GeneratedQuestion, "questionType" | "correctAnswer"> & Partial<Pick<GeneratedQuestion, "marking">>,
  studentAnswer: string
): boolean {
  if (!studentAnswer || !question.correctAnswer) return false;

  if (toPlainWords(question.correctAnswer) === toPlainWords(studentAnswer)) return true;

  return findQuestionType(question.questionType)?.isRight?.(question.correctAnswer, studentAnswer, question.marking) ?? false;
}

// ─── Two-pass grading ───────────────────────────────────────────────────────

export interface GradedAnswer {
  score: number;
  /** null when the AI grader was unavailable and the answer awaits regrading. */
  isCorrect: boolean | null;
  rubricBreakdown: RubricBreakdown | null;
  /** Set when the AI was not sure of its mark for a long answer. */
  needsReview?: boolean;
}

type GradedQuestion = Pick<
  GeneratedQuestion,
  "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks" | "marking"
> & { options?: string[] | null };

export function isOpenEndedQuestion(
  question: Pick<GradedQuestion, "questionType" | "marking" | "options" | "correctAnswer">
): boolean {
  return findQuestionType(question.questionType)?.isWritten === true && !needsExactWord(question);
}

const checkParts = ({ questionType, correctAnswer }: Pick<GradedQuestion, "questionType" | "correctAnswer">, answer: string) =>
  findQuestionType(questionType)?.checkParts?.(correctAnswer, answer) ?? null;

/** Whether only the AI can tell what an answer is worth. Blanks that are right or empty need no AI. */
export function needsAiGrading(question: GradedQuestion, answer: string): boolean {
  if (!isOpenEndedQuestion(question) || !answer.trim() || evaluateAnswer(question, answer)) return false;
  return checkParts(question, answer)?.some(({ result }) => result === "wrong") ?? true;
}

/** The parts that the app has judged itself: true for right, false for empty and null for the AI to judge. */
export const getSettledParts = (question: GradedQuestion, answer: string): Array<boolean | null> | undefined =>
  checkParts(question, answer)?.map(({ result }) => (result === "wrong" ? null : result === "right"));

export function positiveScore(question: Pick<GeneratedQuestion, "positiveMarks">): number {
  const value = Number(question.positiveMarks ?? 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** Full marks for every criterion, for a short answer that repeats the model answer. */
function fullCriteria(question: GradedQuestion, maxScore: number): RubricBreakdown | null {
  const criteria = getQuestionCriteria(question);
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
export function deterministicGrade(question: GradedQuestion, answer: string): GradedAnswer {
  const type = findQuestionType(question.questionType);
  const maxPoints = positiveScore(question);
  const isCorrect = evaluateAnswer(question, answer);
  const negativeMarks = Number(question.negativeMarks ?? 0);
  const penalty = Number.isFinite(negativeMarks) ? Math.abs(negativeMarks) : 0;
  if (givesPartMarks(question) && !isCorrect) {
    const count = type?.countRight?.(question.correctAnswer, answer, question.options);
    const score = !count ? 0 : count.right > 0 ? roundScore(maxPoints * (count.share ?? count.right / count.total)) : -penalty;
    return { score, isCorrect, rubricBreakdown: null };
  }
  const parts = checkParts(question, answer);
  if (parts && !isCorrect) {
    const criteria = getQuestionCriteria(question);
    const shares = splitMarks(criteria, maxPoints);
    const results = toCriterionResults(criteria, shares.map((share, i) => (parts[i]?.result === "right" ? share : 0)), maxPoints);
    const earned = roundScore(results.reduce((sum, { marks = 0 }) => sum + marks, 0));
    const isWrong = earned === 0 && parts.some(({ result }) => result === "wrong");
    const score = isWrong ? -penalty : earned;
    return { score, isCorrect, rubricBreakdown: { awardedScore: score, maxScore: maxPoints, criteria: results } };
  }
  // An unreadable key is our fault, never the student's.
  const keyIsReadable = type?.isKeyReadable?.(question.correctAnswer) ?? true;
  const isAnswered = answer.trim() !== "" && !type?.isBlank?.(answer);
  const score = isCorrect ? maxPoints : isAnswered && keyIsReadable ? -penalty : 0;
  return { score, isCorrect, rubricBreakdown: isCorrect ? fullCriteria(question, maxPoints) : null };
}
