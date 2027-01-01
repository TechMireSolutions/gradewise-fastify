import { QUESTION_TYPES, findQuestionType } from "../config/questionTypes/index.js";

const TYPE_BY_ALIAS = Object.fromEntries(
  Object.entries(QUESTION_TYPES).flatMap(([type, { aliases = [] }]) => aliases.map((alias) => [alias, type]))
);

/** The canonical type of a question, or "" when it has none. */
export function getQuestionType(question) {
  const key = String(question?.question_type || question?.questionType || "")
    .toLowerCase()
    .replace(/-/g, "_");
  return TYPE_BY_ALIAS[key] ?? key;
}

/** Whether a question of a running exam has an answer yet. */
export function isQuestionAnswered(question) {
  const answer = String(question?.answer ?? "").trim();
  return Boolean(answer) && (findQuestionType(getQuestionType(question))?.isAnswered?.(answer) ?? true);
}
