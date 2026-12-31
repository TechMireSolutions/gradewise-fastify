/** The question types an assessment can have, and what a new block of each starts with. */

export const QUESTION_TYPE_META = {
  multiple_choice: {
    value: "multiple_choice",
    label: "Multiple Choice",
    shortLabel: "MCQ",
    defaultCount: 5,
    defaultDuration: 60,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-indigo-500",
    description: "Single-best-answer choices (A–F)",
    suggestions: [
      "Use common mistakes as the wrong options.",
      "Avoid \"all of the above\" and \"none of the above\".",
      "Start each question with a short scenario.",
    ],
  },
  short_answer: {
    value: "short_answer",
    label: "Short Answer",
    shortLabel: "Short",
    defaultCount: 3,
    defaultDuration: 120,
    defaultPositiveMarks: 2,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-emerald-500",
    description: "Conceptual answers evaluated semantically",
    suggestions: [
      "Ask for reasons, not definitions.",
      "Base each question on a short case study.",
      "Make each answer possible in two or three sentences.",
    ],
  },
  true_false: {
    value: "true_false",
    label: "True / False",
    shortLabel: "T/F",
    defaultCount: 5,
    defaultDuration: 30,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-amber-500",
    description: "Factual binary statements",
    suggestions: [
      "Use an equal number of true and false statements.",
      "Base false statements on common misconceptions.",
      "Avoid words like \"always\" and \"never\".",
    ],
  },
  fill_in_the_blank: {
    value: "fill_in_the_blank",
    label: "Fill in the Blank",
    shortLabel: "Blank",
    defaultCount: 4,
    defaultDuration: 45,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-violet-500",
    description: "Key-term completion statements",
    suggestions: [
      "Leave out key terms, not small words.",
      "Make sure only one answer fits each blank.",
      "Put the blank near the end of the sentence.",
    ],
  },
  matching: {
    value: "matching",
    label: "Matching",
    shortLabel: "Match",
    defaultCount: 2,
    defaultDuration: 90,
    defaultPositiveMarks: 2,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-sky-500",
    description: "1-to-1 column pairing exercises",
    suggestions: [
      "Match terms with their definitions.",
      "Match causes with their effects.",
      "Keep all items in a question on one topic.",
    ],
  },
};

export const QUESTION_TYPE_LIST = Object.values(QUESTION_TYPE_META);

export const DURATION_PRESETS = [
  { seconds: 30, label: "30s" },
  { seconds: 45, label: "45s" },
  { seconds: 60, label: "1m" },
  { seconds: 90, label: "1.5m" },
  { seconds: 120, label: "2m" },
  { seconds: 180, label: "3m" },
  { seconds: 300, label: "5m" },
];


export const getTypeMeta = (type) => QUESTION_TYPE_META[type] || QUESTION_TYPE_META.multiple_choice;

let fallbackCounter = 0;

/** Generates a stable unique key for dynamic form rows (blocks / links). */
export function createUniqueId(prefix = "item") {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}-${Date.now()}-${fallbackCounter}`;
}

/** Builds a new question block populated with recommended defaults for its type. */
export function createBlockForType(type = "multiple_choice") {
  const meta = getTypeMeta(type);
  return {
    id: createUniqueId("block"),
    questionType: meta.value,
    questionCount: meta.defaultCount,
    durationPerQuestion: meta.defaultDuration,
    numOptions: meta.numOptions,
    leftCount: meta.leftCount,
    rightCount: meta.rightCount,
    positiveMarks: meta.defaultPositiveMarks,
    negativeMarks: meta.defaultNegativeMarks,
    instructions: "",
    difficulty: "",
    pageFrom: "",
    pageTo: "",
  };
}
