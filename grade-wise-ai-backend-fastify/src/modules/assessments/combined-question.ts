/** Builds the four-language form of a question, so that the AI does not have to write everything twice. */
import type { LanguageCode } from "../../constants/languages.js";
import { isRecord } from "../../ai/parse-json.js";
import { COMBINED_ORDER, combineInline, combineLines } from "./prompts/exam-languages.js";
import { findQuestionType } from "./question-types/index.js";
import type { Translations } from "./question-types/types.js";
import { combineWritten } from "./question-types/written-answer.js";
import { rawQuestionText, type RawQuestion } from "./raw-question.js";
import { asTexts } from "./text-compare.js";

/** Adds the combined texts to a question that has only its translations. */
export function combineTranslations(question: RawQuestion, questionType: string): RawQuestion {
  const given = question["translations"];
  if (rawQuestionText(question) !== undefined || !isRecord(given)) return question;
  // An incomplete question is asked for again.
  if (!COMBINED_ORDER.map((code) => given[code]).every((own) => isRecord(own) && rawQuestionText(own))) return question;

  const own = (code: LanguageCode) => given[code] as RawQuestion;
  const translations: Translations = {
    own,
    text: (read) => combineInline((code) => String(read(own(code)) ?? "")),
    lists: (read) => {
      const inLanguage = (code: LanguageCode) => asTexts(read(own(code)));
      const length = Math.min(...COMBINED_ORDER.map((code) => inLanguage(code).length));
      return Array.from({ length }, (_, i) => combineInline((code) => String(inLanguage(code)[i])));
    },
  };
  return {
    ...question,
    question_text: combineLines((code) => String(rawQuestionText(own(code)) ?? "")),
    ...(findQuestionType(questionType)?.combine ?? combineWritten)(translations),
  };
}
