import type { GeneratedQuestion } from "../../db/schema.js";
import {
  type GradeOpenEndedOptions,
  collectUngradedOpenEndedItems,
  gradeOpenEndedAnswers,
  toGradedAnswer,
} from "./ai-grading.js";
import {
  type GradedAnswer,
  positiveScore,
  deterministicGrade,
  isOpenEndedQuestion,
} from "./local-grading.js";

/**
 * Strict two-pass grading for a submission.
 *
 * Pass 1 (0 LLM tokens): objective questions (MCQ, true/false, matching) and
 * any exact-match answer are scored locally via evaluateAnswer().
 * Pass 2 (one LLM call): only the remaining non-empty open-ended answers are
 * sent as one minified JSON payload with compact rubrics. Answers the LLM did
 * not grade stay ungraded (isCorrect: null) instead of being penalized. The LLM never receives source PDF pages or chunk text.
 */
export async function gradeAnswers(
  questions: GeneratedQuestion[],
  answers: Map<number, string>,
  options: GradeOpenEndedOptions = {}
): Promise<Map<number, GradedAnswer>> {
  const grades = new Map<number, GradedAnswer>();
  const byId = new Map(questions.map((question) => [question.id, question]));
  const items = collectUngradedOpenEndedItems(questions, answers);
  const llmResults = await gradeOpenEndedAnswers(items, options);

  for (const [questionId, answer] of answers) {
    const question = byId.get(questionId);
    if (!question) continue;

    const maxPoints = positiveScore(question);
    const local = deterministicGrade(question, answer);
    if (!isOpenEndedQuestion(question) || local.isCorrect || !answer.trim()) {
      grades.set(questionId, local);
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
