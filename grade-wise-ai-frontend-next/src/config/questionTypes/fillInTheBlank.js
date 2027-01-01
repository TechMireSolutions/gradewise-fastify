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
    text: "Sentences with one missing word or short phrase.",
    className: "border-primary/25 bg-primary/5 text-primary",
  },
  marking: {
    setting: "acceptsSameMeaning",
    default: true,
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
  isMarkedByAi: (marking) => marking?.acceptsSameMeaning !== false,
  getNotes: (marking, penalty, text) => [marking?.acceptsSameMeaning === false ? text.exactWord : text.sameMeaning],
  isTypedAnswer: true,
  hasBlanksInText: true,
  paper: "gap",

  toReadable: (answer) => {
    const blanks = parseBlanks(answer);
    return blanks && (blanks.some(Boolean) ? blanks.map((blank) => blank || "—").join(", ") : "");
  },
};
