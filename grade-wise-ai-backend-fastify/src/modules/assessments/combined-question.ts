/** Builds the four-language form of a question, so that the AI does not have to write everything twice. */
import type { LanguageCode } from "../../constants/languages.js";
import { isRecord } from "../../ai/parse-json.js";
import { resolveChoiceKey } from "../student-assessments/question-content.js";
import { COMBINED_ORDER, combineInline, combineLines, trueFalseOptions } from "./prompts/exam-languages.js";
import {
  rawCorrectAnswer,
  rawLeftItems,
  rawQuestionText,
  rawRightItems,
  rawRubricPoints,
  type RawQuestion,
} from "./raw-question.js";

type Read = (own: RawQuestion) => unknown;

/** Adds the combined texts to a question that has only its translations. */
export function combineTranslations(question: RawQuestion, questionType: string): RawQuestion {
  const given = question["translations"];
  if (rawQuestionText(question) !== undefined || !isRecord(given)) return question;
  const translations = COMBINED_ORDER.map((code) => given[code]);
  // An incomplete question is asked for again.
  if (!translations.every((own) => isRecord(own) && rawQuestionText(own))) return question;

  const own = (code: LanguageCode) => given[code] as RawQuestion;
  const text = (read: Read) => (code: LanguageCode) => String(read(own(code)) ?? "");
  const listOf = (read: Read, code: LanguageCode): unknown[] => {
    const list = read(own(code));
    return Array.isArray(list) ? list : [];
  };
  const combineLists = (read: Read): string[] =>
    Array.from({ length: Math.min(...COMBINED_ORDER.map((code) => listOf(read, code).length)) }, (_, i) =>
      combineInline((code) => String(listOf(read, code)[i]))
    );

  const combined: RawQuestion = { ...question, question_text: combineLines(text(rawQuestionText)) };
  if (questionType === "matching") {
    return { ...combined, left_items: combineLists(rawLeftItems), right_items: combineLists(rawRightItems) };
  }
  if (questionType === "multiple_choice") {
    const readOptions: Read = (one) => one["options"];
    const options = combineLists(readOptions);
    const correct = COMBINED_ORDER.map((code) => {
      const list = listOf(readOptions, code).map((option) => String(option).trim());
      return list.indexOf(resolveChoiceKey(list, rawCorrectAnswer(own(code))) ?? "");
    });
    // The languages must agree on the answer.
    const isAgreed = correct.every((index) => index === correct[0]);
    return {
      ...combined,
      options,
      correct_answer: (isAgreed && options[correct[0] ?? -1]) || combineInline(text(rawCorrectAnswer)),
    };
  }
  if (questionType === "true_false") {
    const answers = COMBINED_ORDER.map((code) => {
      const words = trueFalseOptions(code);
      return words.indexOf(resolveChoiceKey(words, rawCorrectAnswer(own(code))) ?? "");
    });
    const agreed = answers.every((index) => index === answers[0]) && trueFalseOptions("all")[answers[0] ?? -1];
    return { ...combined, correct_answer: agreed || combineInline(text(rawCorrectAnswer)) };
  }
  const rubric = combineLists(rawRubricPoints);
  return {
    ...combined,
    correct_answer: combineInline(text(rawCorrectAnswer)),
    ...(rubric.length > 0 && { rubric_points: rubric }),
    // The scoring points are read from the question only.
    translations: Object.fromEntries(
      COMBINED_ORDER.map((code) => {
        const { rubric_points: _points, rubricPoints: _camel, ...rest } = own(code);
        return [code, rest];
      })
    ),
  };
}
