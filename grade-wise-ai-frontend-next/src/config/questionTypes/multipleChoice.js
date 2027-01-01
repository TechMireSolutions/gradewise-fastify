import { ASSESSMENT_LIMITS as LIMITS } from "../assessmentRules.js";

export const multipleChoice = {
  settingsName: "multipleChoice",
  label: "Multiple Choice",
  shortLabel: "MCQ",
  description: "Single-best-answer choices (A–F)",
  barClass: "bg-series-1",
  defaults: { count: 5, seconds: 60, marks: 1 },
  suggestions: [
    "Use common mistakes as the wrong options.",
    "Avoid \"all of the above\" and \"none of the above\".",
    "Start each question with a short scenario.",
  ],
  size: {
    fields: { numOptions: "num_options" },
    inputId: "options",
    label: "Options per Question",
    hint: `Standard is 4 choices (A, B, C, D). Range: ${LIMITS.MIN_OPTIONS}–${LIMITS.MAX_OPTIONS}.`,
    missing: "Number of options is required for multiple choice questions",
    min: LIMITS.MIN_OPTIONS,
    max: LIMITS.MAX_OPTIONS,
    default: 4,
  },
  countGuesses: ({ numOptions }) => Number(numOptions),
  paper: "choices",
};
