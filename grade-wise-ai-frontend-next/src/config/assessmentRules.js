/** How hard a block's questions should be. The values match the backend's `BLOCK_DIFFICULTIES`. */
export const BLOCK_DIFFICULTIES = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
  { value: "mixed", label: "Mixed (easy to hard)" },
];

/** What a block's questions ask of students, from remembering to judging: the backend's `THINKING_LEVELS`. */
export const THINKING_LEVELS = [
  { value: "knowledge", label: "Knowledge", hint: "Remember facts, names and definitions." },
  { value: "understanding", label: "Understanding", hint: "Explain or interpret in their own words." },
  { value: "application", label: "Application", hint: "Use what they know in a new situation." },
  { value: "analysis", label: "Analysis and above", hint: "Compare, find causes or errors, and judge." },
];

/** When students see the marks of their long answers: the backend's `LONG_ANSWER_RELEASES`. */
export const LONG_ANSWER_RELEASES = [
  { value: "at_once", label: "As soon as they are marked" },
  { value: "after_review", label: "After I have reviewed each long answer" },
];

/**
 * Limits for building an assessment, used by the form controls and both schemas.
 * They mirror the backend `src/modules/assessments/assessments.schema.ts`.
 */
export const ASSESSMENT_LIMITS = {
  MIN_TITLE: 3,
  MAX_TITLE: 200,
  MAX_PROMPT: 5000,
  MAX_BLOCK_INSTRUCTIONS: 1000,
  MAX_PAGE: 10_000,
  MIN_BLOCKS: 1,
  MAX_BLOCKS: 10,
  MIN_QUESTIONS: 1,
  MAX_QUESTIONS: 50,
  MIN_DURATION: 30,
  /** Long answers can have more: `getMaxSeconds`. */
  MAX_DURATION: 600,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 6,
  MIN_PAIRS: 2,
  MAX_PAIRS: 10,
  MIN_ATTEMPTS: 1,
  MAX_ATTEMPTS: 20,
  MAX_LINKS: 10,
  MIN_MARKS: 0.01,
  MAX_MARKS: 100,
  MAX_CRITERIA: 5,
  MAX_CRITERION_NAME: 60,
  MAX_CRITERION_DESCRIPTION: 200,
  MAX_SET_NAME: 60,
};

/** The database keeps two decimals of marks; more would be rounded without telling anyone. */
export const hasTwoDecimals = (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
