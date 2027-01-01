import { isRecord } from "../../../ai/parse-json.js";
import {
  alignMatchingColumns,
  cleanExtraItems,
  countPairs,
  extractMatchingFromCorrectAnswer,
  extractMatchingFromOptions,
} from "../matching-pairs.js";
import { rawCorrectAnswer, rawExtraItems, rawLeftItems, rawRightItems, type RawQuestion } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import { exampleList, type QuestionBlockLike, type QuestionTypeDefinition } from "./types.js";

/** Both columns are equally long, because each left item has exactly one match. */
const pairCount = (block: QuestionBlockLike): number => Math.max(2, block.leftCount ?? block.rightCount ?? 4);

const extraCount = (block: QuestionBlockLike): number => block.settings?.extraItems ?? 0;

const toOptions = (leftItems: unknown, rightItems: unknown, extraItems: readonly string[] = []): string[] => [
  JSON.stringify({ leftItems, rightItems, ...(extraItems.length > 0 && { extraItems }) }),
];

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
  settings: ["extraItems"],

  prompt: (block) => {
    const pairs = pairCount(block);
    const extras = extraCount(block);
    return {
      text: "what to match",
      size: `exactly ${pairs} pairs${extras > 0 ? ` and ${extras} extra` : ""}`,
      rule: `right_items[i] is the match for left_items[i], and fits no other item.${
        extras > 0 ? ' "extra_items" look like right_items but are the match for none of left_items.' : ""
      }`,
      fields: (write) => ({
        left_items: exampleList(pairs, (n) => write(`item ${n}`)),
        right_items: exampleList(pairs, (n) => write(`match for item ${n}`)),
        ...(extras > 0 && { extra_items: exampleList(extras, () => write("believable item that matches nothing")) }),
      }),
    };
  },

  complete: (question, block) => {
    const { extra_items: _snake, extraItems: _camel, ...kept } = question;
    const extras = cleanExtraItems(rawExtraItems(question), rawRightItems(question)).slice(0, extraCount(block));
    return extras.length > 0 ? { ...kept, extra_items: extras } : kept;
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
    const extraItems = cleanExtraItems(rawExtraItems(question) ?? embedded?.extraItems, rightItems);
    return { ...rest, options: toOptions(leftItems, rightItems, extraItems), correctAnswer };
  },

  hasAskedSize: (question, block) =>
    [rawLeftItems(question), rawRightItems(question)].every((items) => new Set(asTexts(items)).size === pairCount(block)) &&
    asTexts(rawExtraItems(question)).length === extraCount(block),

  combine: ({ lists }) => {
    const extras = lists(rawExtraItems);
    return {
      left_items: lists(rawLeftItems),
      right_items: lists(rawRightItems),
      ...(extras.length > 0 && { extra_items: extras }),
    };
  },

  list: (question) => {
    const given = rawCorrectAnswer(question);
    const { leftItems, rightItems, correctAnswer = given } = alignMatchingColumns(
      rawLeftItems(question),
      rawRightItems(question),
      given
    );
    const { options, translations } = question;
    const extraItems = cleanExtraItems(rawExtraItems(question), rightItems);
    return {
      leftItems,
      rightItems,
      extraItems,
      correctAnswer,
      ...(leftItems.length > 0 && rightItems.length > 0
        ? { options: toOptions(leftItems, rightItems, extraItems) }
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
   * only on the items themselves and reveals nothing about the pairs, or which ones are extra.
   */
  toStudentOptions: ({ options, correctAnswer }) => {
    const columns = extractMatchingFromOptions(options) ?? extractMatchingFromCorrectAnswer(correctAnswer);
    if (!columns) return null;
    const { leftItems, rightItems, extraItems } = columns;
    const allRight = [rightItems, extraItems].flatMap((items): unknown[] => (Array.isArray(items) ? items : []));
    return toOptions(leftItems, allRight.sort((a, b) => (String(a) < String(b) ? -1 : 1)));
  },

  isRight: (correctAnswer, answer) => {
    const pairs = countPairs(correctAnswer, answer);
    return pairs !== null && pairs.right === pairs.total;
  },
  countRight: countPairs,
} as const satisfies QuestionTypeDefinition;
