/**
 * Extracts and aligns matching-question columns from every shape produced by
 * AI/prompt normalizers: dedicated leftItems/rightItems (or left_items/right_items),
 * a JSON string in options[0], or language-specific translations.
 */
const LANG_ORDER = ["ur", "en", "ar", "fa"];
const COMBINED_LANG_TAG = /\[(EN|UR|AR|FA)\]/gi;

/** Picks one language from AI strings like "[EN] ... | [UR] ... | [AR] ... | [FA] ...". */
function stripLanguageTags(value, preferredLang) {
  if (typeof value !== "string" || !COMBINED_LANG_TAG.test(value)) return value;
  COMBINED_LANG_TAG.lastIndex = 0;
  const matches = [
    ...value.matchAll(/\[(EN|UR|AR|FA)\]\s*([\s\S]*?)(?=\s*\[(?:EN|UR|AR|FA)\]|$)/gi),
  ];
  if (matches.length === 0) return value.trim();

  const byLang = new Map();
  for (const m of matches) byLang.set(m[1].toLowerCase(), m[2].trim());
  const preferred = preferredLang?.toLowerCase();
  const order = preferred && preferred !== "all"
    ? [preferred, ...LANG_ORDER.filter((l) => l !== preferred)]
    : LANG_ORDER;
  for (const lang of order) {
    if (byLang.get(lang)) return byLang.get(lang);
  }
  return matches[0][2].trim();
}

function toStringArray(value, preferredLang) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const raw = typeof item === "string" || typeof item === "number"
        ? String(item)
        : String(item?.text ?? item?.label ?? item?.value ?? "");
      return stripLanguageTags(raw, preferredLang).trim();
    })
    .filter(Boolean);
}

function parsePairsJson(raw, preferredLang) {
  let parsed = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("{")) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const left = parsed.leftItems ?? parsed.left_items ?? parsed.left;
  const right = parsed.rightItems ?? parsed.right_items ?? parsed.right;
  if (Array.isArray(left) || Array.isArray(right)) {
    return {
      leftItems: toStringArray(left, preferredLang),
      rightItems: toStringArray(right, preferredLang),
      extraItems: toStringArray(parsed.extraItems ?? parsed.extra_items, preferredLang),
    };
  }
  return null;
}

function columnsFromSource(source, preferredLang) {
  const leftItems = toStringArray(source.leftItems ?? source.left_items ?? source.left, preferredLang);
  const rightItems = toStringArray(source.rightItems ?? source.right_items ?? source.right, preferredLang);
  if (leftItems.length > 0 || rightItems.length > 0) {
    const extraItems = toStringArray(source.extraItems ?? source.extra_items, preferredLang);
    return { leftItems, rightItems, extraItems };
  }

  const options = Array.isArray(source.options)
    ? source.options
    : source.options && typeof source.options === "object"
      ? [source.options]
      : typeof source.options === "string"
        ? [source.options]
        : [];
  for (const option of options) {
    const parsed = parsePairsJson(option, preferredLang);
    if (parsed) return parsed;
    const candidate =
      typeof option === "string" ? option : option?.text ?? option?.label ?? option?.value;
    const parsedCandidate = parsePairsJson(candidate, preferredLang);
    if (parsedCandidate) return parsedCandidate;
  }
  return null;
}

/** Builds the canonical aligned correct_answer JSON for editing/saving pairs. */
export function buildMatchingAnswerMap(leftItems, rightItems) {
  return JSON.stringify(
    Object.fromEntries(leftItems.map((left, i) => [left, rightItems[i] ?? ""]))
  );
}

export function extractMatchingColumns(question, selectedLanguage = "en") {
  if (!question || typeof question !== "object") {
    return { leftItems: [], rightItems: [], extraItems: [] };
  }

  const localized =
    selectedLanguage && selectedLanguage !== "all"
      ? question.translations?.[selectedLanguage] ?? null
      : null;

  for (const source of [localized, question]) {
    if (!source || typeof source !== "object") continue;
    const columns = columnsFromSource(source, selectedLanguage);
    if (columns) return columns;
  }

  return { leftItems: [], rightItems: [], extraItems: [] };
}

function parseAnswerMap(raw, leftItems, rightItems, preferredLang) {
  let parsed = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = trimmed;
    }
  }
  const map = new Map();
  const setPair = (left, right) => {
    if (left == null || right == null) return;
    const l = stripLanguageTags(String(left), preferredLang).trim().toLowerCase();
    const r = stripLanguageTags(String(right), preferredLang).trim();
    if (l && r) map.set(l, r);
  };

  if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (Array.isArray(entry) && entry.length >= 2) setPair(entry[0], entry[1]);
      else if (entry && typeof entry === "object") {
        setPair(entry.left ?? entry.leftItems ?? entry.question ?? entry.term,
          entry.right ?? entry.rightItems ?? entry.answer ?? entry.definition);
      }
    }
  } else if (parsed && typeof parsed === "object") {
    for (const [left, right] of Object.entries(parsed)) {
      if (right != null && typeof right !== "object") setPair(left, right);
    }
  } else if (typeof parsed === "string") {
    // "1-A, 2-C, 3-B, 4-D" or "1 -> A | 2 -> C"
    const indexLetter = /([1-9]\d*)\s*(?:->|→|=>|=|:|-)\s*([A-J])(?=$|[\s,;|)])/g;
    let sawIndexMapping = false;
    for (const m of parsed.matchAll(indexLetter)) {
      const left = leftItems[Number(m[1]) - 1];
      const right = rightItems[m[2].toUpperCase().charCodeAt(0) - 65];
      if (left && right) {
        setPair(left, right);
        sawIndexMapping = true;
      }
    }
    // "Term -> Definition" per line or semicolon
    if (!sawIndexMapping) {
      for (const line of parsed.split(/[\r\n;]+/)) {
        const arrow = line.match(/^\s*([^:=>-]{2,}?)\s*(?:->|→|=>|=|:)\s*(.+?)\s*$/);
        if (arrow) setPair(arrow[1], arrow[2]);
      }
    }
  }
  return map.size > 0 ? map : null;
}

/**
 * Returns equal-length left/right arrays with rightItems[i] aligned to the
 * correct match for leftItems[i] using the question's correct_answer mapping.
 * `extraItems` are those of the right column that are left over.
 */
export function alignMatchingRows(question, selectedLanguage = "en") {
  const { leftItems, rightItems, extraItems } = extractMatchingColumns(question, selectedLanguage);
  if (leftItems.length === 0 || rightItems.length === 0) {
    return { leftItems, rightItems, extraItems };
  }

  const localized =
    selectedLanguage && selectedLanguage !== "all"
      ? question.translations?.[selectedLanguage] ?? null
      : null;
  const rawAnswer =
    localized?.correct_answer ??
    localized?.correctAnswer ??
    question.correct_answer ??
    question.correctAnswer;
  const answerMap = parseAnswerMap(rawAnswer, leftItems, rightItems, selectedLanguage);
  const rightByKey = new Map(rightItems.map((r) => [r.toLowerCase(), r]));

  const count = Math.min(leftItems.length, rightItems.length);
  const alignedLeft = [];
  const alignedRight = [];
  const usedRight = new Set();

  for (let i = 0; i < count; i++) {
    const left = leftItems[i];
    const mapped = answerMap?.get(left.toLowerCase());
    let match = mapped ? rightByKey.get(mapped.toLowerCase()) : undefined;
    if (!match || usedRight.has(match.toLowerCase())) {
      match = rightItems.find((r) => !usedRight.has(r.toLowerCase()));
    }
    if (!match) break;
    usedRight.add(match.toLowerCase());
    alignedLeft.push(left);
    alignedRight.push(match);
  }

  const unused = [...rightItems, ...extraItems].filter((item) => !usedRight.has(item.toLowerCase()));
  return { leftItems: alignedLeft, rightItems: alignedRight, extraItems: unused };
}
