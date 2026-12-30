/**
 * Defaults for a question block. The column defaults in db/schema.ts repeat
 * these values because migrations are generated from that file on its own.
 */
export const QUESTION_BLOCK_DEFAULTS = {
  questionCount: 5,
  durationPerQuestion: 60,
  numOptions: 4,
  leftCount: 3,
  rightCount: 4,
  positiveMarks: 1,
  negativeMarks: 0.25,
} as const;
