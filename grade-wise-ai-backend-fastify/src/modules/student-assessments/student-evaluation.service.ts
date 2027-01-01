import type { GeneratedQuestion } from "../../db/schema.js";
import {
  type GradeOpenEndedOptions,
  collectUngradedOpenEndedItems,
  gradeOpenEndedAnswers,
  toGradedAnswer,
  type GradingItem,
  type GradingResult,
} from "./ai-grading.js";
import type { AttemptPassage } from "./attempt-passages.js";
import { gradeLongAnswers } from "./long-answer-grading.js";
import {
  type GradedAnswer,
  positiveScore,
  deterministicGrade,
  needsAiGrading,
} from "./local-grading.js";

/** A student waits for these marks. What has not started by then is graded by the sweep, within minutes. */
const START_WITHIN_MS = 30_000;

/** Long answers get calls of their own. All the others share one. */
export async function gradeWithAi(
  items: GradingItem[],
  options: GradeOpenEndedOptions,
  startWithinMs?: number
): Promise<Map<number, GradingResult>> {
  const results = await Promise.all([
    gradeOpenEndedAnswers(items.filter(({ wordLimit }) => !wordLimit), options),
    gradeLongAnswers(items.filter(({ wordLimit }) => wordLimit), options, startWithinMs),
  ]);
  return new Map(results.flatMap((graded) => [...graded]));
}

/**
 * Strict two-pass grading for a submission.
 *
 * Pass 1 (0 LLM tokens): objective questions (MCQ, true/false, matching) and
 * any exact-match answer are scored locally via evaluateAnswer().
 * Pass 2: only the remaining non-empty open-ended answers are sent to the LLM,
 * as minified JSON with compact rubrics. Answers the LLM did not grade stay ungraded (isCorrect: null) instead of being penalized. The LLM never receives source PDF pages or chunk text, only the passage that a question is about.
 */
export async function gradeAnswers(
  questions: GeneratedQuestion[],
  answers: Map<number, string>,
  options: GradeOpenEndedOptions = {},
  passages: readonly AttemptPassage[] = []
): Promise<Map<number, GradedAnswer>> {
  const grades = new Map<number, GradedAnswer>();
  const byId = new Map(questions.map((question) => [question.id, question]));
  const items = collectUngradedOpenEndedItems(questions, answers, passages);
  const llmResults = await gradeWithAi(items, options, START_WITHIN_MS);

  for (const [questionId, answer] of answers) {
    const question = byId.get(questionId);
    if (!question) continue;

    const maxPoints = positiveScore(question);
    if (!needsAiGrading(question, answer)) {
      grades.set(questionId, deterministicGrade(question, answer));
      continue;
    }

    const llm = llmResults.get(questionId);
    grades.set(
      questionId,
      llm ? toGradedAnswer(llm, maxPoints) : { score: 0, isCorrect: null, rubricBreakdown: null }
    );
  }

  return grades;
}
