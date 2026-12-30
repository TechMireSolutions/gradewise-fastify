export const BLANK_PATTERN = /(\[_{2,}\]|_{2,}|\[blank\]|\{\{blank\}\})/gi;

export function splitBlankSegments(text) {
  if (!text) return { parts: [""], blankCount: 0 };
  const parts = String(text).split(BLANK_PATTERN);
  let blankCount = 0;
  for (let i = 1; i < parts.length; i += 2) {
    blankCount += 1;
  }
  return { parts, blankCount };
}

export function parseBlankValues(answer, blankCount) {
  if (blankCount <= 1) return [answer || ""];
  if (!answer) return Array(blankCount).fill("");
  try {
    const parsed = JSON.parse(answer);
    if (Array.isArray(parsed)) {
      return Array.from({ length: blankCount }, (_, i) => String(parsed[i] ?? ""));
    }
  } catch {
    // Fallback if stored as plain string
  }
  const arr = Array(blankCount).fill("");
  arr[0] = String(answer);
  return arr;
}
