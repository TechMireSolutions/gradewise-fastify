import { getPartialMarking, getPartialNotes, parseTextList, toComparable } from "./answerLists.js";

export const ordering = {
  settingsName: "ordering",
  label: "Ordering",
  shortLabel: "Order",
  description: "Items to put in the right order",
  barClass: "bg-series-7",
  defaults: { count: 2, seconds: 90, marks: 2 },
  suggestions: [
    "Use the steps of a process.",
    "Use events that happened one after the other.",
    "Say in the question where to start.",
  ],
  settings: [
    {
      name: "items",
      label: "Items per question",
      default: 5,
      options: [3, 4, 5, 6, 7, 8].map((count) => ({ value: count, label: String(count), note: `${count} items` })),
    },
  ],
  marking: getPartialMarking({
    yes: "For each item followed by the right one",
    no: "All or nothing",
    yesHint: "One item in the wrong place does not lose all the marks.",
    noHint: "One item in the wrong place loses all the marks.",
    yesSummary: "Marks for each item followed by the right one",
    noSummary: "The whole order must be right",
    penaltyHint: "Taken only when no item is followed by the right one. Use 0 for no penalty.",
  }),
  getNotes: (rule, penalty, text) =>
    getPartialNotes(rule, penalty, { part: text.eachStep, partPenalty: text.stepPenalty, all: text.wholeOrder }),
  paper: "order",

  isAnswered: (answer) => parseTextList(answer)?.length !== 0,
  toReadable: (answer) => parseTextList(answer)?.map((item, index) => `${index + 1}. ${item}`).join("\n") ?? null,
  /** Its options are its items, which the answers already show. */
  hidesOptions: true,
  rightParts: { text: "items followed by the right one", label: "correctSteps" },
  countRight: (correctAnswer, studentAnswer) => {
    const key = (parseTextList(correctAnswer) ?? []).map(toComparable);
    const given = (parseTextList(studentAnswer) ?? []).map(toComparable);
    if (key.length < 2 || given.length === 0) return null;
    const right = key.slice(0, -1).filter((item, index) => given.includes(item) && given[given.indexOf(item) + 1] === key[index + 1]);
    return { right: right.length, total: key.length - 1 };
  },
};
