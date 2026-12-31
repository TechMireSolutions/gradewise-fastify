/** Line colors that stay apart from each other on a light and a dark card. */
export const PAIR_PALETTE = [
  "#4a7fb0",
  "#b07d2b",
  "#4f8a6b",
  "#a8596b",
  "#7a7f88",
  "#5a9aa3",
  "#94704f",
  "#7d74a8",
];

/** The color of the pair that starts at a Column A row. */
export const getPairColor = (leftIdx) => PAIR_PALETTE[leftIdx % PAIR_PALETTE.length];

/**
 * Deterministic shuffle so Column B isn't trivially aligned with Column A
 * on every row, while remaining hydration-safe across renders.
 */
export function deterministicShuffleIndices(items) {
  const n = items.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  if (n <= 1) return indices;

  let seed = 0;
  for (const item of items) {
    for (let i = 0; i < item.length; i++) {
      seed = (seed * 31 + item.charCodeAt(i)) >>> 0;
    }
  }

  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  // Avoid leaving every single item in its original aligned slot when n >= 2.
  if (indices.every((val, idx) => val === idx)) {
    [indices[0], indices[1]] = [indices[1], indices[0]];
  }
  return indices;
}

export function buildBezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1);
  const curve = Math.max(40, dx * 0.48);
  const dir = x2 >= x1 ? 1 : -1;
  return `M ${x1} ${y1} C ${x1 + curve * dir} ${y1}, ${x2 - curve * dir} ${y2}, ${x2} ${y2}`;
}

export function getRelativePoint(board, el) {
  if (!board || !el) return null;
  const bRect = board.getBoundingClientRect();
  const eRect = el.getBoundingClientRect();
  return {
    x: eRect.left - bRect.left + eRect.width / 2,
    y: eRect.top - bRect.top + eRect.height / 2,
  };
}

export function computeLineCoords(
  board,
  matches,
  leftDots,
  rightDots,
  includeCorrectness = false
) {
  const next = [];
  for (const [leftStr, rightOrigIdx] of Object.entries(matches)) {
    const leftIdx = Number(leftStr);
    const p1 = getRelativePoint(board, leftDots.get(leftIdx));
    const p2 = getRelativePoint(board, rightDots.get(rightOrigIdx));
    if (p1 && p2) {
      next.push({
        leftIdx,
        rightOrigIdx,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        ...(includeCorrectness ? { isCorrect: leftIdx === rightOrigIdx } : {}),
      });
    }
  }
  return next;
}

export function parseSavedMatches(rawAnswer, leftItems, rightItems) {
  let selectedPairs = [];
  try {
    const parsed = JSON.parse(rawAnswer || "[]");
    if (Array.isArray(parsed)) selectedPairs = parsed;
  } catch {
    selectedPairs = [];
  }

  const map = {};
  for (const entry of selectedPairs) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const [leftText, rightText] = entry;
    const leftIdx = leftItems.indexOf(leftText);
    const rightOrigIdx = rightItems.indexOf(rightText);
    if (leftIdx !== -1 && rightOrigIdx !== -1) {
      map[leftIdx] = rightOrigIdx;
    }
  }
  return map;
}

/** Pairs a left item with a right item, releasing any other left item that held it. */
export function assignMatch(matches, leftIdx, rightIdx) {
  const others = Object.entries(matches).filter(([, right]) => right !== rightIdx);
  return { ...Object.fromEntries(others), [leftIdx]: rightIdx };
}

export function clearMatch(matches, leftIdx) {
  if (!(leftIdx in matches)) return matches;
  const next = { ...matches };
  delete next[leftIdx];
  return next;
}
