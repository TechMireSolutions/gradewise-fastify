export function parseQuestionOptions(options) {
  if (!options) return null;

  try {
    const parsed = typeof options === "string" ? JSON.parse(options) : options;
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === "object") return parsed;
    return null;
  } catch {
    return null;
  }
}

export function mapQuestionsWithParsedOptions(questions) {
  return questions.map((q) => ({
    ...q,
    options: parseQuestionOptions(q.options),
  }));
}
