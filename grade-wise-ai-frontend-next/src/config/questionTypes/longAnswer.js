import { shortAnswer } from "./shortAnswer.js";

/** What the backend takes when a block does not say. */
const DEFAULT_WORD_LIMIT = 300;

/** How many words of an answer are marked. `rule` is a block, or a question of an exam or a preview. */
const getWordLimit = (rule) => Number(rule.wordLimit ?? rule.word_limit ?? rule.settings?.wordLimit) || DEFAULT_WORD_LIMIT;

export const longAnswer = {
  settingsName: "longAnswer",
  label: "Long Answer",
  shortLabel: "Long",
  description: "Essays and detailed answers, marked on your criteria",
  barClass: "bg-series-10",
  defaults: { count: 1, seconds: 1800, marks: 10 },
  maxSeconds: 10_800,
  suggestions: [
    "Ask students to compare two views and judge them.",
    "Name the points that every answer should cover.",
    "Use a situation that students have not seen in class.",
  ],
  info: {
    text: "The AI marks each answer twice and takes the average. Where the two marks are far apart, you are asked to check.",
    className: "border-primary/25 bg-primary/5 text-primary",
  },
  settings: [
    {
      name: "wordLimit",
      label: "Most words in an answer",
      default: DEFAULT_WORD_LIMIT,
      min: 50,
      max: 3000,
      step: 50,
      hint: "Students can write more, but only the words up to this number are marked. They are told so while they write.",
      describe: (words) => `Up to ${words} words`,
    },
  ],
  marking: shortAnswer.marking,
  isMarkedByAi: () => true,
  getNotes: (rule, penalty, text) => [
    text.wordLimit.replace("{count}", getWordLimit(rule)),
    ...(rule.marking?.criteria ? [] : [text.modelAnswer]),
  ],
  isTypedAnswer: true,
  /** Too long to read beside the model answer. */
  isLongText: true,
  getWordLimit,
  paper: "lines",
};
