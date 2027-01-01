/**
 * Items to sort into groups. They are kept as matching keeps its columns: the items as the left one and
 * the groups as the right one. The answer is an object from each item to its group.
 */
import { isRecord } from "../../../ai/parse-json.js";
import { shuffled } from "../../../utils/shuffle.js";
import { countPairs, extractMatchingFromOptions } from "../matching-pairs.js";
import { rawCorrectAnswer, rawLeftItems, rawRightItems, type RawQuestion } from "../raw-question.js";
import { areDifferent, asTexts, toPlainWords } from "../text-compare.js";
import { exampleList, REASON, type QuestionBlockLike, type QuestionTypeDefinition } from "./types.js";

const groupCount = (block: QuestionBlockLike): number => block.settings?.groups ?? 2;
const itemCount = (block: QuestionBlockLike): number => block.settings?.groupItems ?? 6;

const toTexts = (value: unknown): string[] => asTexts(value).map((text) => text.trim()).filter(Boolean);

/** From each item to its group. Empty when it cannot be read. */
export function readSortingKey(value: unknown): Record<string, unknown> {
  try {
    const key: unknown = typeof value === "string" ? JSON.parse(value) : value;
    return isRecord(key) ? key : {};
  } catch {
    return {};
  }
}

interface SortedItems {
  items: string[];
  groups: string[];
  /** The place of each item's group, or -1. */
  places: number[];
}

function readSorted(question: RawQuestion, answer: unknown = rawCorrectAnswer(question)): SortedItems {
  const embedded = extractMatchingFromOptions(question["options"]);
  const items = toTexts(rawLeftItems(question) ?? embedded?.leftItems);
  const groups = toTexts(rawRightItems(question) ?? embedded?.rightItems);
  const key = readSortingKey(answer);
  return { items, groups, places: items.map((item) => groups.indexOf(String(key[item] ?? "").trim())) };
}

const toOptions = ({ items, groups }: SortedItems): string[] => [JSON.stringify({ leftItems: items, rightItems: groups })];

const toKey = ({ items, groups, places }: SortedItems): Record<string, string> =>
  Object.fromEntries(items.map((item, index) => [item, groups[places[index] ?? -1] ?? ""]));

/** Whether every item has one group, and can be told from the others. */
const isSortable = ({ items, groups, places }: SortedItems): boolean =>
  items.length > 1 &&
  groups.length > 1 &&
  places.every((place) => place >= 0) &&
  [items, groups].every((texts) => new Set(texts.map(toPlainWords)).size === texts.length);

export const categorizing = {
  settingsName: "categorizing",
  defaults: { seconds: 120, marks: 3 },
  paper: "groups",
  marking: "partial",
  settings: ["groups", "groupItems"],

  prompt: (block) => {
    const groups = groupCount(block);
    const items = itemCount(block);
    return {
      size: `exactly ${groups} groups and ${items} items in all`,
      text: "what to sort, and by what",
      rule: '"group_items"[i] holds the items of "groups"[i]. Each item belongs to exactly one group, which no expert would dispute, and does not give it away by repeating its name. No group is empty, and they need not be equally large. Do not list the items in "question_text".',
      fields: (write) => ({
        ...REASON,
        groups: exampleList(groups, (n) => write(`group ${n}`)),
        // As many as asked for, spread over the groups.
        group_items: Array.from({ length: groups }, (_, group) =>
          exampleList(Math.ceil((items - group) / groups), () => write(`item of group ${group + 1}`))
        ),
      }),
    };
  },

  complete: (question, _block, _language, random) => {
    const { groups: names, group_items: lists, ...kept } = question;
    const groups = toTexts(names);
    const sorted = (Array.isArray(lists) ? lists : []).map(toTexts);
    // Without its text the question is not usable, and is asked for again.
    if (groups.length !== sorted.length || sorted.some((items) => items.length === 0)) return {};
    const pairs = shuffled(sorted.flatMap((items, place) => items.map((item) => [item, groups[place] ?? ""] as const)), random);
    return {
      ...kept,
      left_items: pairs.map(([item]) => item),
      right_items: shuffled(groups, random),
      correct_answer: Object.fromEntries(pairs),
    };
  },

  read: ({ rawAnswer, options: _options, ...rest }, question) => {
    const sorted = readSorted(question, rawAnswer);
    return isSortable(sorted) ? { ...rest, options: toOptions(sorted), correctAnswer: JSON.stringify(toKey(sorted)) } : null;
  },

  hasAskedSize: (question, block) => {
    const { items, groups, places } = readSorted(question);
    return (
      items.length === itemCount(block) &&
      groups.length === groupCount(block) &&
      areDifferent(items) &&
      new Set(places).size === groups.length
    );
  },

  /** The same item must be in the same group in every language. */
  hasAgreedKey: ({ translations }) => {
    const places = Object.values(isRecord(translations) ? translations : {}).map((own) =>
      isRecord(own) ? readSorted(own).places.join() : ""
    );
    return new Set(places).size === 1 && !places[0]?.includes("-1");
  },

  combine: ({ own, lists }) => {
    const sorted = { items: lists(rawLeftItems), groups: lists(rawRightItems), places: readSorted(own("en")).places };
    return { left_items: sorted.items, right_items: sorted.groups, correct_answer: toKey(sorted) };
  },

  list: (question) => {
    const sorted = readSorted(question);
    const { translations } = question;
    return {
      ...(sorted.items.length > 0 && { leftItems: sorted.items, rightItems: sorted.groups, options: toOptions(sorted) }),
      correctAnswer: isSortable(sorted) ? JSON.stringify(toKey(sorted)) : undefined,
      ...(isRecord(translations) && { translations }),
    };
  },

  isRight: (correctAnswer, answer) => {
    const count = countPairs(correctAnswer, answer);
    return count !== null && count.right === count.total;
  },
  countRight: countPairs,
  isBlank: (answer) => answer.trim().startsWith("{") && Object.values(readSortingKey(answer)).every((group) => !group),
} as const satisfies QuestionTypeDefinition;
