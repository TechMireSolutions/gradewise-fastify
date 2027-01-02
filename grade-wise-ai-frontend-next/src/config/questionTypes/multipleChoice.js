import { ASSESSMENT_LIMITS as LIMITS } from "../assessmentRules.js";

export const multipleChoice = {
  settingsName: "multipleChoice",
  label: "Multiple Choice",
  shortLabel: "MCQ",
  description: "One right answer from 2 to 6 choices",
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
    label: "Options per question",
    hint: `Standard is 4 choices (A, B, C, D). Range: ${LIMITS.MIN_OPTIONS}–${LIMITS.MAX_OPTIONS}.`,
    missing: "Number of options is required for multiple choice questions",
    min: LIMITS.MIN_OPTIONS,
    max: LIMITS.MAX_OPTIONS,
    default: 4,
  },
  settings: [
    {
      name: "style",
      label: "Question style",
      default: "standard",
      options: [
        { value: "standard", label: "Standard", hint: "One question with its choices." },
        {
          value: "assertion_reason",
          label: "Assertion and reason",
          note: "Assertion and reason",
          hint: "Students decide whether two statements are true, and whether the second explains the first.",
          fixedSize: { count: 4, text: "Every question has the same four choices, always in the same order." },
        },
        {
          value: "statements",
          label: "Statements I, II, III",
          note: "Statements I, II, III",
          hint: "Students decide which of three statements are correct, such as “I and III only”.",
        },
        {
          value: "scenario",
          label: "Scenario",
          note: "Scenario",
          hint: "Each question starts with a short situation. Give students more time to read.",
        },
      ],
    },
  ],
  countGuesses: ({ numOptions, settings }) => (settings?.style === "assertion_reason" ? 4 : Number(numOptions)),
  paper: "choices",
};
