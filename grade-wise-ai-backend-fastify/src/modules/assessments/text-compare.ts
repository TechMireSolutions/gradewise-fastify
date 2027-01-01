/** Small helpers for comparing the texts of AI-written questions. */

/** Without case, spaces and punctuation, which differ between questions that say the same. */
export const toComparable = (text: unknown): string =>
  String(text ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

export const asTexts = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
