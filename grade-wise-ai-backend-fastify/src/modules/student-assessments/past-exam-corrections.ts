import type { GeneratedQuestion, StudentAnswer } from "../../db/schema.js";
import { deterministicGrade, isOpenEndedQuestion } from "./student-evaluation.service.js";

export type GradedRow = { question: GeneratedQuestion; answer: StudentAnswer };

export type Correction =
  /** Localized True/False key that was graded incorrectly. */
  | { kind: "true_false"; answerId: number; oldScore: number; isCorrect: boolean; score: number }
  /** Written answer the AI never graded; cleared so the regrade sweep picks it up. */
  | { kind: "needs_ai"; answerId: number; oldScore: number };

const PLACEHOLDER_TEXT =
  /^Question \d+(?: \((?:generation failed|multiple_choice|short_answer|true_false|matching|fill_in_the_blank)\))?$/;

/** Questions saved by old versions when AI generation failed; not fairly gradable. */
export function isPlaceholderQuestion(question: Pick<GeneratedQuestion, "questionText">): boolean {
  return PLACEHOLDER_TEXT.test(question.questionText.trim());
}

/**
 * Finds the correction a stored grade needs, or null when it stands.
 * AI-graded answers always store a rubric breakdown, so a wrong written answer
 * without one was penalized during an AI outage. That is only true for exams
 * submitted after AI grading shipped (`aiGradingSince`); before then exact
 * match was the actual grading rule.
 */
export function findCorrection(
  { question, answer }: GradedRow,
  aiGradingSince: Date
): Correction | null {
  if (answer.isCorrect === null || isPlaceholderQuestion(question)) return null;
  const given = answer.studentAnswer ?? "";
  const oldScore = Number(answer.score ?? 0);

  if (question.questionType === "true_false") {
    const { isCorrect, score } = deterministicGrade(question, given);
    if (isCorrect === answer.isCorrect && score === oldScore) return null;
    return { kind: "true_false", answerId: answer.id, oldScore, isCorrect: isCorrect === true, score };
  }

  const neverGradedByAi =
    isOpenEndedQuestion(question) &&
    !answer.isCorrect &&
    !answer.rubricBreakdown &&
    given.trim() !== "" &&
    answer.submittedAt >= aiGradingSince;
  return neverGradedByAi ? { kind: "needs_ai", answerId: answer.id, oldScore } : null;
}
