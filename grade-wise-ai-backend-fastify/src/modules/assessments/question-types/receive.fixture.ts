/** Takes an AI question through the same steps as `writeQuestions`, for tests. */
import type { BlockSettings } from "../../../db/schema.js";
import { seededRandom } from "../../../utils/shuffle.js";
import { toQuestionContent } from "../../student-assessments/question-content.js";
import { combineTranslations } from "../combined-question.js";
import type { PromptLanguage } from "../prompts/exam-languages.js";
import { completeQuestion, finishQuestion, isAsAsked, isUsable } from "../question-checks.js";
import type { RawQuestion } from "../raw-question.js";
import type { QuestionBlockLike } from "./types.js";

export const blockOf = (questionType: string, settings: BlockSettings, extra: Partial<QuestionBlockLike> = {}): QuestionBlockLike => ({
  questionType,
  questionCount: 1,
  settings,
  ...extra,
});

/** What happens to one AI question, as in `writeQuestions`. */
export function receive(question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage = "en", seed = "a") {
  const type = block.questionType;
  const complete = combineTranslations(completeQuestion(question, block, language, seededRandom(seed)), type);
  return {
    isUsable: isUsable(complete, type, language),
    isAsAsked: isAsAsked(complete, block, language),
    question: finishQuestion(complete, type, language, seededRandom(seed)),
  };
}
export const contentOf = (question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage = "en", seed = "a") =>
  toQuestionContent(receive(question, block, language, seed).question, block.questionType);

export const LANGUAGES = ["en", "ur", "ar", "fa"] as const;
export const inAll = (own: RawQuestion) => Object.fromEntries(LANGUAGES.map((code) => [code, own]));
