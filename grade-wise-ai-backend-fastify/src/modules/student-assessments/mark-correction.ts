/** The grade that a teacher gives by hand in place of the app's. */
import type { GeneratedQuestion, RubricBreakdown } from "../../db/schema.js";
import { AppError } from "../../utils/errors.js";
import { roundScore } from "../../utils/scores.js";
import { getQuestionCriteria, splitMarks } from "../assessments/marking.js";
import { positiveScore, toCriterionResults, type GradedAnswer } from "./local-grading.js";

/** One mark, or one for each criterion, in their order, when the question is marked on criteria. */
export interface MarkInput {
  score?: number;
  criteria?: number[];
}

type MarkedQuestion = Pick<GeneratedQuestion, "questionType" | "marking" | "positiveMarks" | "correctAnswer">;

const invalid = (message: string) => new AppError("INVALID_MARK", message, 400);

function assertWithin(mark: number, maxMarks: number, name: string): void {
  if (mark < 0 || mark > maxMarks) throw invalid(`${name} must be from 0 to ${maxMarks}.`);
}

/** What each mark can be at most, or an empty list for a question without criteria. */
export const getCriteriaToMark = (question: MarkedQuestion) =>
  toCriterionResults(getQuestionCriteria(question), [], positiveScore(question)).map(({ criterion, key, maxMarks }) => ({ criterion, key, maxMarks }));

/**
 * The AI's feedback explains its own mark. It is kept only while the answer is still not fully right:
 * beside full marks it would name mistakes, and "Correct." would stay on an answer that lost marks.
 */
function keepFeedback(current: RubricBreakdown | null, isCorrect: boolean) {
  const wasCorrect = current !== null && current.awardedScore >= current.maxScore;
  return current?.feedback && !isCorrect && !wasCorrect ? { feedback: current.feedback } : {};
}

export function correctGrade(
  question: MarkedQuestion,
  current: RubricBreakdown | null,
  { score, criteria: marks }: MarkInput
): GradedAnswer {
  const maxScore = positiveScore(question);
  const criteria = getQuestionCriteria(question);
  const toGrade = (awardedScore: number, results: RubricBreakdown["criteria"]): GradedAnswer => {
    const isCorrect = awardedScore >= maxScore;
    return {
      score: awardedScore,
      isCorrect,
      // Answers that were graded without a breakdown do not get an empty one.
      rubricBreakdown:
        current || results.length > 0
          ? { awardedScore, maxScore, criteria: results, ...keepFeedback(current, isCorrect) }
          : null,
    };
  };

  if (criteria.length === 0) {
    if (score === undefined) throw invalid("This question has no criteria. Give one mark for the answer.");
    assertWithin(score, maxScore, "The mark");
    return toGrade(roundScore(score), []);
  }
  if (marks?.length !== criteria.length) throw invalid("Give a mark for each criterion of this question.");
  splitMarks(criteria, maxScore).forEach((share, index) => assertWithin(marks[index] ?? 0, share, `Criterion ${index + 1}`));
  const results = toCriterionResults(criteria, marks, maxScore);
  return toGrade(roundScore(results.reduce((sum, { marks: earned = 0 }) => sum + earned, 0)), results);
}
