/** Small helpers for comparing the texts of AI-written questions. */

/** Without case, spaces and punctuation, which differ between questions that say the same. */
export const toComparable = (text: unknown): string =>
  String(text ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

/** Typed characters can be stored in two ways, and words can have extra spaces between them. */
export const toPlainWords = (text: string): string => text.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

export const asTexts = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
