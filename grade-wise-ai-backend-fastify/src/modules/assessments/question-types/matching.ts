import { isRecord } from "../../../ai/parse-json.js";
import {
  alignMatchingColumns,
  countPairs,
  extractMatchingFromCorrectAnswer,
  extractMatchingFromOptions,
} from "../matching-pairs.js";
import { rawCorrectAnswer, rawLeftItems, rawRightItems, type RawQuestion } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import { exampleList, type QuestionBlockLike, type QuestionTypeDefinition } from "./types.js";

/** Both columns are equally long, because each left item has exactly one match. */
const pairCount = (block: QuestionBlockLike): number => Math.max(2, block.leftCount ?? block.rightCount ?? 4);

const toOptions = (leftItems: unknown, rightItems: unknown): string[] => [JSON.stringify({ leftItems, rightItems })];

/** One language of a question, with its columns in the order of its pairs. */
function alignTranslation(own: RawQuestion, leftItems: string[], rightItems: string[]): RawQuestion {
  const aligned = alignMatchingColumns(
    rawLeftItems(own) ?? leftItems,
    rawRightItems(own) ?? rightItems,
    rawCorrectAnswer(own)
  );
  return {
    ...own,
    left_items: aligned.leftItems,
    right_items: aligned.rightItems,
    ...(aligned.correctAnswer && { correct_answer: aligned.correctAnswer }),
  };
}

export const matching = {
  settingsName: "matching",
  defaults: { seconds: 90, marks: 2 },
  paper: "columns",
  marking: "perPair",

  prompt: {
    text: "what to match",
    size: (block) => `exactly ${pairCount(block)} pairs`,
    rule: "right_items[i] is the match for left_items[i], and fits no other item.",
    fields: (block, write) => ({
      left_items: exampleList(pairCount(block), (n) => write(`item ${n}`)),
      right_items: exampleList(pairCount(block), (n) => write(`match for item ${n}`)),
    }),
  },

  read: ({ rawAnswer, ...rest }, question) => {
    const embedded =
      extractMatchingFromOptions(question["options"]) ?? extractMatchingFromCorrectAnswer(rawAnswer);
    const aligned = alignMatchingColumns(
      rawLeftItems(question) ?? embedded?.leftItems,
      rawRightItems(question) ?? embedded?.rightItems,
      rawAnswer
    );
    const { leftItems, rightItems } = aligned;
    const correctAnswer = String(aligned.correctAnswer ?? rawAnswer ?? "").trim();
    if (leftItems.length === 0 || rightItems.length === 0 || !correctAnswer) return null;
    return { ...rest, options: toOptions(leftItems, rightItems), correctAnswer };
  },

  hasAskedSize: (question, block) =>
    [rawLeftItems(question), rawRightItems(question)].every((items) => new Set(asTexts(items)).size === pairCount(block)),

  combine: ({ lists }) => ({ left_items: lists(rawLeftItems), right_items: lists(rawRightItems) }),

  list: (question) => {
    const given = rawCorrectAnswer(question);
    const { leftItems, rightItems, correctAnswer = given } = alignMatchingColumns(
      rawLeftItems(question),
      rawRightItems(question),
      given
    );
    const { options, translations } = question;
    return {
      leftItems,
      rightItems,
      correctAnswer,
      ...(leftItems.length > 0 && rightItems.length > 0
        ? { options: toOptions(leftItems, rightItems) }
        : Array.isArray(options) && { options: options as string[] }),
      ...(isRecord(translations) && {
        translations: Object.fromEntries(
          Object.entries(translations).map(([code, own]) => [
            code,
            own && typeof own === "object" ? alignTranslation(own as RawQuestion, leftItems, rightItems) : own,
          ])
        ),
      }),
    };
  },

  /**
   * Columns are stored row-aligned with their answers, so Column B is sorted: its order then depends
   * only on the items themselves and reveals nothing about the pairs.
   */
  toStudentOptions: ({ options, correctAnswer }) => {
    const columns = extractMatchingFromOptions(options) ?? extractMatchingFromCorrectAnswer(correctAnswer);
    if (!columns) return null;
    const { leftItems, rightItems } = columns;
    return toOptions(
      leftItems,
      Array.isArray(rightItems) ? [...rightItems].sort((a, b) => (String(a) < String(b) ? -1 : 1)) : []
    );
  },

  isRight: (correctAnswer, answer) => {
    const pairs = countPairs(correctAnswer, answer);
    return pairs !== null && pairs.right === pairs.total;
  },
  countRight: countPairs,
} as const satisfies QuestionTypeDefinition;
