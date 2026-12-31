export const ATTEMPT_PRESETS = [1, 2, 3, 5];

export const PROMPT_DIRECTIVE_CHIPS = [
  "Focus on conceptual understanding rather than rote memorization.",
  "Include applied problem-solving and analytical scenarios.",
  "Graduate difficulty smoothly from foundational to challenging.",
  "Ground questions in practical real-world examples.",
  "Avoid ambiguous phrasing and trivial recall items.",
  "Test common misconceptions and edge cases.",
];

/** The text with `phrase` added on a line of its own, or taken out if it is there. */
export function toggleSuggestion(text, phrase) {
  const current = String(text || "");
  if (current.includes(phrase)) {
    return current
      .replace(phrase, "")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  return [current.trim(), phrase].filter(Boolean).join("\n");
}
