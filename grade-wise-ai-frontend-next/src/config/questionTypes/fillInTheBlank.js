import { splitBlankRuns } from "../../utils/blankSegments.js";

/** Whether students choose from words given: known from the block, or from the words of a question. */
const hasWordBank = ({ settings, options }) => settings?.wordBank ?? options?.length > 1;

/** Whether a block asks for several blanks, or a question has them. */
const hasSeveralBlanks = ({ settings, question_text: text, questionText = text }) =>
  settings ? settings.blanks > 1 : splitBlankRuns(questionText).blankCount > 1;

/** Several blanks are stored as a JSON list. Null for a single blank, which is stored as its text. */
function parseBlanks(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed.map((part) => String(part ?? "").trim()) : null;
  } catch {
    return null;
  }
}

export const fillInTheBlank = {
  settingsName: "fillBlank",
  aliases: ["fill_in_blank"],
  label: "Fill in the Blank",
  shortLabel: "Blank",
  description: "Key-term completion statements",
  barClass: "bg-series-4",
  defaults: { count: 4, seconds: 45, marks: 1 },
  suggestions: [
    "Leave out key terms, not small words.",
    "Make sure only one answer fits each blank.",
    "Put the blank near the end of the sentence.",
  ],
  info: {
    text: "Sentences with missing words or short phrases.",
    className: "border-primary/25 bg-primary/5 text-primary",
  },
  settings: [
    {
      name: "blanks",
      label: "Blanks per question",
      default: 1,
      options: Array.from({ length: 10 }, (_, index) => ({
        value: index + 1,
        label: String(index + 1),
        ...(index > 0 && { note: `${index + 1} blanks`, hint: "Each blank is worth an equal share of the marks." }),
      })),
    },
    {
      name: "wordBank",
      label: "Word bank",
      default: false,
      options: [
        { value: false, label: "No, students type the words" },
        {
          value: true,
          label: "Yes, students choose the words",
          note: "Word bank",
          hint: "Shows the right words mixed with a few wrong ones. Marked at once without AI.",
        },
      ],
    },
  ],
  marking: {
    setting: "acceptsSameMeaning",
    default: true,
    /** Words from a word bank are right or wrong, so there is nothing to choose. */
    applies: (rule) => !hasWordBank(rule),
    getPenaltyHint: (rule) =>
      hasSeveralBlanks(rule) ? "Taken only when no blank is right. Use 0 for no penalty." : null,
    choice: {
      label: "Accepted answers",
      yes: "Same meaning",
      no: "Exact word only",
      yesHint: "The AI accepts other words with the same meaning, and can give part of the marks.",
      noHint: "Marked at once without AI. Capital letters do not matter, but spelling does.",
      isYesByDefault: true,
    },
    summarize: (isYes) => (isYes ? "Words with the same meaning are accepted" : "Only the exact word counts"),
  },
  isMarkedByAi: (rule = {}) => rule.marking?.acceptsSameMeaning !== false && !hasWordBank(rule),
  getNotes: (rule, penalty, text) => {
    const accepted = rule.marking?.acceptsSameMeaning === false ? text.exactWord : text.sameMeaning;
    return [
      hasWordBank(rule) ? text.wordBank : accepted,
      ...(hasSeveralBlanks(rule) ? [text.eachBlank, ...(penalty > 0 ? [text.blankPenalty] : [])] : []),
    ];
  },
  isTypedAnswer: true,
  hasBlanksInText: true,
  paper: "gap",

  /** Its options are its word bank, which the answers already show. */
  hidesOptions: true,
  isAnswered: (answer) => parseBlanks(answer)?.some(Boolean) ?? true,
  toReadable: (answer) => {
    const blanks = parseBlanks(answer);
    return blanks && (blanks.some(Boolean) ? blanks.map((blank) => blank || "—").join(", ") : "");
  },
};
