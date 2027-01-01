/** Words what the definition of each question type tells the AI. */
import { LANGUAGE_NAMES, type LanguageCode } from "../../../constants/languages.js";
import { findQuestionType, QUESTION_TYPES } from "../question-types/index.js";
import { REASON, type Example, type QuestionBlockLike, type QuestionTypeDefinition } from "../question-types/types.js";
import { COMBINED_ORDER, type PromptLanguage } from "./exam-languages.js";

const getPrompt = (type: string): QuestionTypeDefinition["prompt"] =>
  (findQuestionType(type) ?? QUESTION_TYPES.multiple_choice).prompt;

export const describeQuestionType = (block: QuestionBlockLike): string =>
  [block.questionType, getPrompt(block.questionType).size?.(block)].filter(Boolean).join(", ");

export const showsMarks = (type: string): boolean => getPrompt(type).showsMarks === true;

export const questionTypeRule = (type: string): string => `${type}: ${getPrompt(type).rule}`;

/** One question of the example reply. Models copy it, so it shows this block's own type and size. */
export function exampleQuestion(id: string, block: QuestionBlockLike, language: PromptLanguage): Record<string, unknown> {
  const { fields, text = "question" } = getPrompt(block.questionType);
  if (language !== "all") {
    const write: Example = (what) => `<${what}>`;
    return { id, question_text: write(text), ...fields(block, write, language) };
  }
  // The app builds the combined text from the translations, so nothing is written twice.
  const write = (code: LanguageCode): Example => (what) => `<${what} in ${LANGUAGE_NAMES[code]}>`;
  const translations = COMBINED_ORDER.map((code) => {
    const { reason: _reason, ...own } = fields(block, write(code), code);
    return [code, { question_text: write(code)(text), ...own }] as const;
  });
  return {
    id,
    ...("reason" in fields(block, write("en"), "en") && REASON),
    translations: Object.fromEntries(translations),
  };
}
