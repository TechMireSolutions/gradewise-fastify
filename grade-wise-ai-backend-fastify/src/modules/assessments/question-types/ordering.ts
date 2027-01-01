import { shuffledApart } from "../../../utils/shuffle.js";
import { rawCorrectAnswer } from "../raw-question.js";
import { areDifferent, asTexts, readTextList, toPlainWords } from "../text-compare.js";
import { combineLists, hasEqualLists, listWithTextKey } from "./list-answer.js";
import { exampleList, REASON, type QuestionBlockLike, type QuestionTypeDefinition } from "./types.js";

const MIN_ITEMS = 3;
const itemCount = (block: QuestionBlockLike): number => block.settings?.items ?? MIN_ITEMS;

const readItems = (value: unknown): string[] => (readTextList(value) ?? []).map(toPlainWords).filter(Boolean);

/** Counts the items that are directly followed by the right next one, so that one moved item does not cost everything. */
const countRight: NonNullable<QuestionTypeDefinition["countRight"]> = (correctAnswer, answer) => {
  const key = readItems(correctAnswer);
  const given = readItems(answer);
  if (key.length < 2 || given.length === 0) return null;
  const isWhole = given.length === key.length && new Set(given).size === given.length;
  const right = isWhole
    ? key.slice(0, -1).filter((item, index) => given[given.indexOf(item) + 1] === key[index + 1] && given.includes(item)).length
    : 0;
  return { right, total: key.length - 1 };
};

export const ordering = {
  settingsName: "ordering",
  defaults: { seconds: 90, marks: 2 },
  paper: "order",
  marking: "partial",
  settings: ["items"],

  prompt: (block) => {
    const count = itemCount(block);
    return {
      size: `exactly ${count} items`,
      text: "what to put in order, and where to start",
      rule: 'Items that have only one right order, which no expert would dispute, such as the steps of a process, events in time or sizes. "items_in_order" lists them in that order: the app mixes them. No item gives its place away with a number, a date or a word such as "first" or "finally". Do not list the items in "question_text".',
      fields: (write) => ({ ...REASON, items_in_order: exampleList(count, (n) => write(`item ${n}`)) }),
    };
  },

  complete: (question, _block, _language, random) => {
    const { items_in_order: given, ...kept } = question;
    const items = asTexts(given).map((item) => item.trim()).filter(Boolean);
    return { ...kept, options: shuffledApart(items, random), correct_answer: items };
  },

  read: ({ rawAnswer, options, ...rest }) => {
    const items = readTextList(rawAnswer) ?? [];
    if (!options || items.length < MIN_ITEMS || options.length !== items.length) return null;
    if (new Set(items.map(toPlainWords)).size < items.length || !items.every((item) => options.includes(item))) return null;
    const correctAnswer = JSON.stringify(items);
    // As students first see them, no two may stand in the right order already.
    return countRight(correctAnswer, JSON.stringify(options))?.right === 0 ? { ...rest, options, correctAnswer } : null;
  },

  hasAskedSize: (question, block) => {
    const items = asTexts(rawCorrectAnswer(question));
    return items.length === itemCount(block) && areDifferent(items);
  },

  hasAgreedKey: hasEqualLists,
  combine: combineLists,
  list: listWithTextKey,

  countRight,
  isRight: (correctAnswer, answer) => {
    const count = countRight(correctAnswer, answer);
    return count !== null && count.right === count.total;
  },
  isBlank: (answer) => readTextList(answer)?.length === 0,
} as const satisfies QuestionTypeDefinition;
