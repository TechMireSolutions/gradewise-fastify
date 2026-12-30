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

export function normalizeQuestionOptionEntries(
  rawOptions,
  { coerceToString = false } = {}
) {
  const parsed = parseQuestionOptions(rawOptions);
  if (!parsed) return [];

  const formatValue = (value) => (coerceToString ? String(value ?? "") : value);

  if (Array.isArray(parsed)) {
    return parsed.map((value, i) => [String.fromCharCode(65 + i), formatValue(value)]);
  }

  return Object.entries(parsed).map(([key, value], i) => [
    /^\d+$/.test(key) ? String.fromCharCode(65 + i) : key,
    formatValue(value),
  ]);
}

export function mapQuestionsWithParsedOptions(questions) {
  return questions.map((q) => ({
    ...q,
    options: parseQuestionOptions(q.options),
  }));
}
