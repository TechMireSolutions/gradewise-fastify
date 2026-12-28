/**
 * Matching-question pair normalization shared by AI generation, preview,
 * physical-paper PDF, and student exam generation.
 *
 * Guarantees that left and right columns always have the SAME length and that
 * row `i` on the right is the exact match for row `i` on the left, using the
 * question's `correct_answer` mapping when available.
 */

function cleanStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") return String(item).trim();
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const candidate = obj["text"] ?? obj["label"] ?? obj["value"] ?? obj["answer"];
        return candidate == null ? "" : String(candidate).trim();
      }
      return "";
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

/** Parses an AI `correct_answer` into a left -> right map (case-insensitive lookup). */
export function parseMatchAnswerMap(raw: unknown): Map<string, string> | null {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") return null;

  const map = new Map<string, string>();
  if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (Array.isArray(entry) && entry.length >= 2) {
        map.set(String(entry[0] ?? "").trim().toLowerCase(), String(entry[1] ?? "").trim());
      } else if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>;
        const left = obj["left"] ?? obj["left_items"] ?? obj["leftItems"] ?? obj["question"] ?? obj["term"];
        const right = obj["right"] ?? obj["right_items"] ?? obj["rightItems"] ?? obj["answer"] ?? obj["definition"];
        if (left != null && right != null) {
          map.set(String(left).trim().toLowerCase(), String(right).trim());
        }
      }
    }
  } else {
    for (const [left, right] of Object.entries(parsed as Record<string, unknown>)) {
      if (right != null && typeof right !== "object") {
        map.set(left.trim().toLowerCase(), String(right).trim());
      }
    }
  }
  return map.size > 0 ? map : null;
}

export interface AlignedMatchingColumns {
  leftItems: string[];
  rightItems: string[];
  correctAnswer?: string;
}

/**
 * Aligns left/right arrays 1-to-1. Excess items on either side are dropped so
 * there are never blank rows; when `correct_answer` supplies the true mapping,
 * right items are placed on the same row as their matching left item.
 */
export function alignMatchingColumns(
  left: unknown,
  right: unknown,
  correctAnswer?: unknown
): AlignedMatchingColumns {
  const leftItems = uniqueStrings(cleanStrings(left));
  const rightItems = uniqueStrings(cleanStrings(right));
  const answerMap = parseMatchAnswerMap(correctAnswer);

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
    ...(answerMap ? { correctAnswer: JSON.stringify(pairs) } : {}),
  };
}
