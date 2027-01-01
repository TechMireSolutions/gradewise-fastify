/** Finds which choice an answer key means. */

const normalizeChoice = (value: unknown): string =>
  String(value ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Ignores an "A)" style label, wrapping quotes and closing punctuation. */
const simplifyChoice = (value: unknown): string =>
  normalizeChoice(value)
    .replace(/^(?:option\s+)?(?:\([a-f]\)|[a-f][).:])\s*(?=\S)/, "")
    .replace(/^["'“”‘’«]+|["'“”‘’».,;:!?。،؛۔؟]+$/g, "")
    .trim();

/**
 * Finds the option an AI answer key means and returns its exact text, because
 * grading compares the key with the option the student picked. Accepts the
 * option text, the text with a label or stray punctuation, or only a letter.
 * Returns null when no option, or more than one, fits.
 */
export function resolveChoiceKey(options: readonly unknown[], rawKey: unknown): string | null {
  for (const normalize of [normalizeChoice, simplifyChoice]) {
    const key = normalize(rawKey);
    if (!key) continue;
    const matches = options.filter((option) => normalize(option) === key);
    if (matches.length > 1) return null;
    if (matches.length === 1) return String(matches[0]).trim();
  }

  const letter = normalizeChoice(rawKey).match(/^(?:option\s+)?\(?([a-f])[).:]?$/)?.[1];
  const option = letter ? options[letter.charCodeAt(0) - 97] : undefined;
  return option == null ? null : String(option).trim() || null;
}
