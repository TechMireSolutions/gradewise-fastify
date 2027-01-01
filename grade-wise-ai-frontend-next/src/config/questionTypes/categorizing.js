import { getPartialMarking, getPartialNotes, parseSorting, toComparable } from "./answerLists.js";

const toOptions = (counts, name) => counts.map((count) => ({ value: count, label: String(count), note: `${count} ${name}` }));

/** "Group: item, item" for each group, in the order of their first items. */
function describeGroups(answer) {
  const groups = new Map();
  for (const [item, group] of Object.entries(parseSorting(answer))) groups.set(group, [...(groups.get(group) ?? []), item]);
  return [...groups].map(([group, items]) => `${group}: ${items.join(", ")}`).join("\n");
}

export const categorizing = {
  settingsName: "categorizing",
  label: "Categorizing",
  shortLabel: "Sort",
  description: "Items to sort into groups",
  barClass: "bg-series-8",
  defaults: { count: 2, seconds: 120, marks: 3 },
  suggestions: [
    "Use groups that do not overlap.",
    "Use examples that students have not seen in class.",
    "Keep all items in a question on one topic.",
  ],
  settings: [
    { name: "groups", label: "Groups per question", default: 3, options: toOptions([2, 3, 4, 5], "groups") },
    { name: "groupItems", label: "Items to sort", default: 8, options: toOptions([6, 7, 8, 9, 10, 11, 12], "items to sort") },
  ],
  marking: getPartialMarking({
    yes: "For each item in the right group",
    no: "All or nothing",
    yesHint: "6 of 8 items in the right group gives three quarters of the marks.",
    noHint: "One item in the wrong group loses all the marks.",
    yesSummary: "Marks for each item in the right group",
    noSummary: "Every item must be in the right group",
    penaltyHint: "Taken only when no item is in the right group. Use 0 for no penalty.",
  }),
  getNotes: (rule, penalty, text) =>
    getPartialNotes(rule, penalty, { part: text.eachItem, partPenalty: text.itemPenalty, all: text.allItems }),
  paper: "groups",

  isAnswered: (answer) => Object.keys(parseSorting(answer)).length > 0,
  toReadable: (answer) => describeGroups(answer) || null,
  /** Its options are its items and groups, which the answers already show. */
  hidesOptions: true,
  rightParts: { text: "items in the right group", label: "correctItems" },
  countRight: (correctAnswer, studentAnswer) => {
    const key = Object.entries(parseSorting(correctAnswer));
    const given = new Map(Object.entries(parseSorting(studentAnswer)).map((pair) => pair.map(toComparable)));
    if (key.length === 0 || given.size === 0) return null;
    return { right: key.filter(([item, group]) => given.get(toComparable(item)) === toComparable(group)).length, total: key.length };
  },
};
