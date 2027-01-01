import { FALSE_WORDS, TRUE_WORDS, normalizeAnswerText } from "../../utils/answerText.js";

export const trueFalse = {
  settingsName: "trueFalse",
  label: "True / False",
  shortLabel: "T/F",
  description: "Factual binary statements",
  barClass: "bg-series-3",
  defaults: { count: 5, seconds: 30, marks: 1 },
  suggestions: [
    "Use an equal number of true and false statements.",
    "Base false statements on common misconceptions.",
    "Avoid words like \"always\" and \"never\".",
  ],
  info: {
    text: "AI will generate factual statements requiring True or False evaluation.",
    className: "border-amber-500/25 bg-amber-500/5 text-amber-700 dark:text-amber-300",
  },
  countGuesses: () => 2,
  paper: "true_false",

  /** Stored as "true" or "false" whatever the exam's language. */
  toReadable: (answer, options) => {
    const given = normalizeAnswerText(answer);
    const words = [TRUE_WORDS, FALSE_WORDS].find((candidates) => candidates.has(given));
    if (!words) return null;
    const optionInExamLanguage = options.find((option) => words.has(normalizeAnswerText(option)));
    return String(optionInExamLanguage ?? (words === TRUE_WORDS ? "True" : "False"));
  },
};
