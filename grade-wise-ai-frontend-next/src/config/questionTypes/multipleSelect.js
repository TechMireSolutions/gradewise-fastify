import { ASSESSMENT_LIMITS as LIMITS } from "../assessmentRules.js";
import { getPartialMarking, getPartialNotes, parseTextList, toComparable } from "./answerLists.js";

/** Fewer would leave too little to weigh up. */
const MIN_OPTIONS = 4;

export const multipleSelect = {
  settingsName: "multipleSelect",
  label: "Multiple Select",
  shortLabel: "Select",
  description: "Choices with several right answers",
  barClass: "bg-series-6",
  defaults: { count: 3, seconds: 90, marks: 2 },
  suggestions: [
    "Use common mistakes as the wrong options.",
    "Ask which statements are true about one topic.",
    "Vary how many options are right.",
  ],
  size: {
    fields: { numOptions: "num_options" },
    inputId: "options",
    label: "Options per question",
    hint: "At least two are right. Students are not told how many.",
    missing: "Number of options is required for multiple select questions",
    min: MIN_OPTIONS,
    max: LIMITS.MAX_OPTIONS,
    default: 5,
  },
  marking: getPartialMarking({
    yes: "For each right choice",
    no: "All or nothing",
    yesHint: "Wrong choices cancel right ones, so choosing everything earns nothing.",
    noHint: "One missing or wrong choice loses all the marks.",
    yesSummary: "Marks for each right choice, less for wrong ones",
    noSummary: "Exactly the right choices must be chosen",
    penaltyHint: "Taken only when no choice is right. Use 0 for no penalty.",
  }),
  getNotes: (rule, penalty, text) =>
    getPartialNotes(rule, penalty, { part: text.eachChoice, partPenalty: text.choicePenalty, all: text.allChoices }),
  paper: "checkboxes",

  isAnswered: (answer) => parseTextList(answer)?.length !== 0,
  toReadable: (answer) => parseTextList(answer)?.join("\n") ?? null,
  rightParts: { text: "right answers chosen" },
  countRight: (correctAnswer, studentAnswer) => {
    const key = new Set(parseTextList(correctAnswer)?.map(toComparable));
    const chosen = new Set(parseTextList(studentAnswer)?.map(toComparable));
    if (key.size === 0 || chosen.size === 0) return null;
    const right = [...chosen].filter((choice) => key.has(choice)).length;
    return { right, total: key.size, wrong: chosen.size - right };
  },
};
