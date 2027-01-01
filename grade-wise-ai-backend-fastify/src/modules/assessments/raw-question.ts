/**
 * Field readers for questions as the AI writes them. Replies mix snake_case,
 * camelCase and shorter names, so every reader of raw questions goes through
 * these. They return the value untouched: callers decide on defaults and on
 * what to reject.
 */
export type RawQuestion = Record<string, unknown>;

export const rawQuestionText = (q: RawQuestion): unknown =>
  q["question_text"] ?? q["questionText"] ?? q["question"];

export const rawCorrectAnswer = (q: RawQuestion): unknown =>
  q["correct_answer"] ?? q["correctAnswer"];

export const rawReferenceAnswer = (q: RawQuestion): unknown =>
  q["referenceAnswer"] ?? q["reference_answer"];

export const rawRubricPoints = (q: RawQuestion): unknown =>
  q["rubricPoints"] ?? q["rubric_points"];

export const rawLeftItems = (q: RawQuestion): unknown =>
  q["left_items"] ?? q["leftItems"] ?? q["columnA"] ?? q["left"];

export const rawRightItems = (q: RawQuestion): unknown =>
  q["right_items"] ?? q["rightItems"] ?? q["columnB"] ?? q["right"];

/** Items of the right column that match nothing. */
export const rawExtraItems = (q: RawQuestion): unknown => q["extra_items"] ?? q["extraItems"];

/** The number the question was asked for with, such as "Q3". */
export const rawQuestionId = (q: RawQuestion): unknown => q["id"] ?? q["question_id"] ?? q["questionId"];
