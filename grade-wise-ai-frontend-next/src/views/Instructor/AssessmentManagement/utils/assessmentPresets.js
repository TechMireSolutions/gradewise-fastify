import { getTypeMeta } from "./questionBlockTypes.js";

/** A preset's question block: the type's defaults plus what the preset changes. */
function presetBlock(questionType, questionCount, overrides = {}) {
  const meta = getTypeMeta(questionType);
  return {
    questionType,
    questionCount,
    durationPerQuestion: meta.defaultDuration,
    numOptions: meta.numOptions,
    leftCount: meta.leftCount,
    rightCount: meta.rightCount,
    positiveMarks: meta.defaultPositiveMarks,
    negativeMarks: meta.defaultNegativeMarks,
    ...overrides,
  };
}

export const ASSESSMENT_PRESETS = [
  {
    id: "quick_quiz",
    label: "Quick Quiz",
    description: "Fast diagnostic check",
    maxAttempts: 2,
    starterPrompt:
      "Create a concise diagnostic quiz focusing on core definitions and foundational understanding.",
    blocks: [
      presetBlock("multiple_choice", 5, { durationPerQuestion: 45 }),
      presetBlock("true_false", 3),
    ],
  },
  {
    id: "balanced_midterm",
    label: "Balanced Midterm",
    description: "Mixed objective & written",
    maxAttempts: 1,
    starterPrompt:
      "Generate a balanced midterm covering conceptual mastery and practical application across topics.",
    blocks: [
      presetBlock("multiple_choice", 8, { negativeMarks: -0.25 }),
      presetBlock("fill_in_the_blank", 4),
      presetBlock("short_answer", 3, { durationPerQuestion: 140, positiveMarks: 3 }),
    ],
  },
  {
    id: "concept_vocab",
    label: "Concept & Vocab",
    description: "Terms, pairs & recall",
    maxAttempts: 2,
    starterPrompt:
      "Emphasize accurate terminology, definitions, and relationships between key concepts.",
    blocks: [
      presetBlock("fill_in_the_blank", 5),
      presetBlock("matching", 2),
      presetBlock("true_false", 4),
    ],
  },
  {
    id: "comprehensive_exam",
    label: "Comprehensive Exam",
    description: "All 5 question formats",
    maxAttempts: 1,
    starterPrompt:
      "Design a comprehensive exam spanning all difficulty tiers with conceptual, analytical, and terminology questions.",
    blocks: [
      presetBlock("multiple_choice", 10, { negativeMarks: -0.25 }),
      presetBlock("true_false", 4),
      presetBlock("fill_in_the_blank", 4),
      presetBlock("matching", 2),
      presetBlock("short_answer", 4, { durationPerQuestion: 180, positiveMarks: 3 }),
    ],
  },
];
