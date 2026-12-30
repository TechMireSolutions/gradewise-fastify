const TYPE_ALIASES = {
  fill_in_blank: "fill_in_the_blank",
  essay: "short_answer",
  long_answer: "short_answer",
};

/** The canonical type of a question, or "" when it has none. */
export function getQuestionType(question) {
  const key = String(question?.question_type || question?.questionType || "")
    .toLowerCase()
    .replace(/-/g, "_");
  return TYPE_ALIASES[key] ?? key;
}
