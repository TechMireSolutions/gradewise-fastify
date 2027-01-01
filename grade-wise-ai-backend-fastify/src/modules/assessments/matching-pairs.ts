/**
 * Matching-question pair normalization shared by AI generation, preview,
 * physical-paper PDF, and student exam generation.
 *
 * Guarantees that left and right columns always have the SAME length and that
 * row `i` on the right is the exact match for row `i` on the left, using the
 * question's `correct_answer` mapping when available.
 */

import { rawExtraItems, rawLeftItems, rawRightItems } from "./raw-question.js";

const LANG_ORDER = ["ur", "en", "ar", "fa"] as const;
const COMBINED_LANG_TAG = /\[(EN|UR|AR|FA)\]/gi;

/** Picks one language from AI strings formatted as "[EN] ... | [UR] ... | [AR] ... | [FA] ...". */
function stripLanguageTags(value: string, preferredLang?: string): string {
  if (!COMBINED_LANG_TAG.test(value)) return value.trim();
  COMBINED_LANG_TAG.lastIndex = 0;

  const matches = [
    ...value.matchAll(/\[(EN|UR|AR|FA)\]\s*([\s\S]*?)(?=\s*\[(?:EN|UR|AR|FA)\]|$)/gi),
  ];
  if (matches.length === 0) return value.trim();

  const byLang = new Map<string, string>();
  for (const m of matches) {
    byLang.set(m[1]!.toLowerCase(), m[2]!.trim());
  }
  const preferred = preferredLang?.toLowerCase();
  const order = preferred && preferred !== "all"
    ? [preferred, ...LANG_ORDER.filter((l) => l !== preferred)]
    : LANG_ORDER;
  for (const lang of order) {
    const found = byLang.get(lang);
    if (found) return found;
  }
  return matches[0]![2]!.trim();
}

function cleanStrings(value: unknown, preferredLang?: string): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      let text = "";
      if (typeof item === "string" || typeof item === "number") text = String(item).trim();
      else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const candidate = obj["text"] ?? obj["label"] ?? obj["value"] ?? obj["answer"];
        text = candidate == null ? "" : String(candidate).trim();
      }
      return stripLanguageTags(text, preferredLang);
    })
    .filter(Boolean);
}

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

/** The extra items of a question, without those that are also the match of something. */
export function cleanExtraItems(extraItems: unknown, rightItems: unknown): string[] {
  const matches = new Set(cleanStrings(rightItems).map((item) => item.toLowerCase()));
  return uniqueStrings(cleanStrings(extraItems)).filter((item) => !matches.has(item.toLowerCase()));
}

/** Parses an AI `correct_answer` into a left -> right map (case-insensitive lookup). */
export function parseMatchAnswerMap(
  raw: unknown,
  leftItems: string[] = [],
  rightItems: string[] = [],
  preferredLang?: string
): Map<string, string> | null {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = trimmed;
    }
  }

  const map = new Map<string, string>();
  const setPair = (left: unknown, right: unknown) => {
    if (left == null || right == null) return;
    const l = stripLanguageTags(String(left), preferredLang).trim().toLowerCase();
    const r = stripLanguageTags(String(right), preferredLang).trim();
    if (l && r) map.set(l, r);
  };

  if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (Array.isArray(entry) && entry.length >= 2) {
        setPair(entry[0], entry[1]);
      } else if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>;
        const left = obj["left"] ?? obj["left_items"] ?? obj["leftItems"] ?? obj["question"] ?? obj["term"];
        const right = obj["right"] ?? obj["right_items"] ?? obj["rightItems"] ?? obj["answer"] ?? obj["definition"];
        setPair(left, right);
      }
    }
  } else if (parsed && typeof parsed === "object") {
    for (const [left, right] of Object.entries(parsed as Record<string, unknown>)) {
      if (right != null && typeof right !== "object") setPair(left, right);
    }
  } else if (typeof parsed === "string") {
    // Format "1-A, 2-C, 3-B, 4-D" or "1 -> A | 2 -> C"
    const indexLetter = /([1-9]\d*)\s*(?:->|→|=>|=|:|-)\s*([A-J])(?=$|[\s,;|)])/g;
    let sawIndexMapping = false;
    for (const m of parsed.matchAll(indexLetter)) {
      const left = leftItems[Number(m[1]) - 1];
      const right = rightItems[m[2]!.toUpperCase().charCodeAt(0) - 65];
      if (left && right) {
        setPair(left, right);
        sawIndexMapping = true;
      }
    }
    // Format "Term -> Definition" (one pair per line or separated by ';')
    if (!sawIndexMapping) {
      for (const line of parsed.split(/[\r\n;]+/)) {
        const arrow = line.match(/^\s*([^:=>-]{2,}?)\s*(?:->|→|=>|=|:)\s*(.+?)\s*$/);
        if (arrow) setPair(arrow[1], arrow[2]);
      }
    }
  }
  return map.size > 0 ? map : null;
}

interface AlignedMatchingColumns {
  leftItems: string[];
  rightItems: string[];
  correctAnswer?: string;
}

/**
 * Aligns left/right arrays 1-to-1. Excess items on either side are dropped so
 * there are never blank rows; when `correct_answer` supplies the true mapping,
 * right items are placed on the same row as their matching left item.
 * Without one, the columns are already aligned and the key is made from them.
 */
export function alignMatchingColumns(
  left: unknown,
  right: unknown,
  correctAnswer?: unknown,
  preferredLang?: string
): AlignedMatchingColumns {
  const leftItems = uniqueStrings(cleanStrings(left, preferredLang));
  const rightItems = uniqueStrings(cleanStrings(right, preferredLang));
  const answerMap = parseMatchAnswerMap(correctAnswer, leftItems, rightItems, preferredLang);

  if (leftItems.length === 0 || rightItems.length === 0) {
    return {
      leftItems,
      rightItems,
      ...(typeof correctAnswer === "string" && correctAnswer.trim()
        ? { correctAnswer: correctAnswer.trim() }
        : {}),
    };
  }

  const rightByKey = new Map<string, string>();
  for (const item of rightItems) rightByKey.set(item.toLowerCase(), item);

  const count = Math.min(leftItems.length, rightItems.length);
  const alignedLeft: string[] = [];
  const alignedRight: string[] = [];
  const usedRight = new Set<string>();
  const pairs: Record<string, string> = {};

  for (let i = 0; i < count; i++) {
    const leftVal = leftItems[i]!;
    const mapped = answerMap?.get(leftVal.toLowerCase());
    let match = mapped ? rightByKey.get(mapped.toLowerCase()) : undefined;
    if (!match || usedRight.has(match.toLowerCase()) || !rightByKey.has(match.toLowerCase())) {
      match = rightItems.find((r) => !usedRight.has(r.toLowerCase()));
    }
    if (!match) break;
    usedRight.add(match.toLowerCase());
    alignedLeft.push(leftVal);
    alignedRight.push(match);
    pairs[leftVal] = match;
  }

  return {
    leftItems: alignedLeft,
    rightItems: alignedRight,
    // Without a key of their own, the rows are the pairs.
    ...(answerMap || correctAnswer == null ? { correctAnswer: JSON.stringify(pairs) } : {}),
  };
}

/** Finds matching columns stored as a JSON option: `['{"leftItems":[…],"rightItems":[…]}']`. */
export function extractMatchingFromOptions(rawOptions: unknown): {
  leftItems?: unknown;
  rightItems?: unknown;
  extraItems?: unknown;
} | null {
  const candidates = Array.isArray(rawOptions)
    ? rawOptions
    : rawOptions != null
      ? [rawOptions]
      : [];
  for (const item of candidates) {
    let parsed: unknown = item;
    if (typeof item === "string") {
      try {
        parsed = JSON.parse(item);
      } catch {
        continue;
      }
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      const leftItems = rawLeftItems(obj);
      const rightItems = rawRightItems(obj);
      if (Array.isArray(leftItems) || Array.isArray(rightItems)) {
        return { leftItems, rightItems, extraItems: rawExtraItems(obj) };
      }
    }
  }
  return null;
}

/** Rebuilds matching columns from an answer key given as an object or a list of pairs. */
export function extractMatchingFromCorrectAnswer(rawAnswer: unknown): {
  leftItems: string[];
  rightItems: string[];
  extraItems?: undefined;
} | null {
  if (!rawAnswer) return null;
  let parsed: unknown = rawAnswer;
  if (typeof rawAnswer === "string") {
    const trimmed = rawAnswer.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (Array.isArray(parsed)) {
    const leftItems: string[] = [];
    const rightItems: string[] = [];
    for (const entry of parsed) {
      if (Array.isArray(entry) && entry.length >= 2) {
        leftItems.push(String(entry[0]));
        rightItems.push(String(entry[1]));
      }
    }
    return leftItems.length > 0 ? { leftItems, rightItems } : null;
  }
  if (parsed && typeof parsed === "object") {
    const entries = Object.entries(parsed as Record<string, unknown>).filter(
      ([k, v]) => k.trim() && v != null && typeof v !== "object"
    );
    if (entries.length > 0) {
      return {
        leftItems: entries.map(([k]) => k.trim()),
        rightItems: entries.map(([, v]) => String(v).trim()),
      };
    }
  }
  return null;
}

/**
 * Normalizes matching question pairs from stringified JSON into array of [left, right] tuples.
 * Supports array of tuples, array of objects, or single object map.
 */
export function normalizeMatchPairs(value: string): Array<[string, string]> | null {
  if (!value || typeof value !== "string") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }

  const pairs: Array<[string, string]> = [];
  const push = (left: unknown, right: unknown) => {
    const l = String(left ?? "").trim().toLowerCase();
    const r = String(right ?? "").trim().toLowerCase();
    if (l && r) pairs.push([l, r]);
  };

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (Array.isArray(item)) {
        if (item.length >= 2) push(item[0], item[1]);
      } else if (item && typeof item === "object") {
        const entries = Object.entries(item as Record<string, unknown>);
        const first = entries[0];
        if (first) push(first[0], first[1]);
      }
    }
  } else if (parsed && typeof parsed === "object") {
    for (const [left, right] of Object.entries(parsed as Record<string, unknown>)) {
      push(left, right);
    }
  }

  return pairs.length > 0 ? pairs : null;
}

/** How many pairs are right, and of how many. Null when the student matched nothing or the key is unreadable. */
export function countPairs(correctAnswer: string, studentAnswer: string): { right: number; total: number } | null {
  const correct = new Map(normalizeMatchPairs(correctAnswer));
  const given = new Map(normalizeMatchPairs(studentAnswer));
  if (correct.size === 0 || given.size === 0) return null;
  const right = [...correct].filter(([left, match]) => given.get(left) === match).length;
  return { right, total: correct.size };
}
