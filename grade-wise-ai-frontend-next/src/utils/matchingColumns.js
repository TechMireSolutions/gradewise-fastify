/**
 * Extracts matching-question columns from every shape produced by AI/prompt
 * normalizers: dedicated leftItems/rightItems (or left_items/right_items),
 * a JSON string in options[0], or language-specific translations.
 */
function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
    .filter(Boolean);
}

function parsePairsJson(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const left = parsed.leftItems ?? parsed.left_items ?? parsed.left;
    const right = parsed.rightItems ?? parsed.right_items ?? parsed.right;
    if (Array.isArray(left) || Array.isArray(right)) {
      return { leftItems: toStringArray(left), rightItems: toStringArray(right) };
    }
  } catch {
    return null;
  }
  return null;
}

function columnsFromSource(source) {
  const leftItems = toStringArray(source.leftItems ?? source.left_items);
  const rightItems = toStringArray(source.rightItems ?? source.right_items);
  if (leftItems.length > 0 || rightItems.length > 0) {
    return { leftItems, rightItems };
  }

  const options = Array.isArray(source.options)
    ? source.options
    : typeof source.options === "string"
      ? [source.options]
      : [];
  for (const option of options) {
    const candidate =
      typeof option === "string" ? option : option?.text ?? option?.label ?? option?.value;
    const parsed = parsePairsJson(candidate);
    if (parsed) return parsed;
  }
  return null;
}

export function extractMatchingColumns(question, selectedLanguage = "en") {
  if (!question || typeof question !== "object") {
    return { leftItems: [], rightItems: [] };
  }

  const localized =
    selectedLanguage && selectedLanguage !== "all"
      ? question.translations?.[selectedLanguage] ?? null
      : null;

  for (const source of [localized, question]) {
    if (!source || typeof source !== "object") continue;
    const columns = columnsFromSource(source);
    if (columns) return columns;
  }

  return { leftItems: [], rightItems: [] };
}
