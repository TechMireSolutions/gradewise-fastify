/** What the types have in common whose answer is a list of their own options. */
import { isRecord } from "../../../ai/parse-json.js";
import { rawCorrectAnswer, type RawQuestion } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import type { ListedParts, QuestionTypeDefinition } from "./types.js";

const readOptions = (question: RawQuestion): unknown => question["options"];

/** The options of every language were mixed in the same way, so their answers stay in step. */
export const combineLists: QuestionTypeDefinition["combine"] = ({ lists }) => ({
  options: lists(readOptions),
  correct_answer: lists(rawCorrectAnswer),
});

/** Whether the lists are equally long in every language. Otherwise one of them has another answer. */
export function hasEqualLists({ translations }: RawQuestion): boolean {
  const sizes = Object.values(isRecord(translations) ? translations : {}).map((own) =>
    isRecord(own) ? [readOptions(own), rawCorrectAnswer(own)].map((list) => asTexts(list).length).join() : ""
  );
  return new Set(sizes).size === 1;
}

/** The key as the JSON text that is stored, rather than as the list that the app made of the reply. */
export function listWithTextKey(question: RawQuestion): ListedParts {
  const { options, translations } = question;
  const key = rawCorrectAnswer(question);
  return {
    ...(Array.isArray(options) && { options: options.map(String) }),
    correctAnswer: Array.isArray(key) ? JSON.stringify(key) : key,
    ...(isRecord(translations) && { translations }),
  };
}
