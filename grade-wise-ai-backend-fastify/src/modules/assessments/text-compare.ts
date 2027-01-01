/** Small helpers for comparing the texts of AI-written questions. */

/** Without case, spaces and punctuation, which differ between questions that say the same. */
export const toComparable = (text: unknown): string =>
  String(text ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

/** Typed characters can be stored in two ways, and words can have extra spaces between them. */
export const toPlainWords = (text: string): string => text.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Whether no two say the same. Symbols alone, such as "+" and "-", all look empty when compared, so they count as different. */
export function areDifferent(texts: readonly string[]): boolean {
  const comparable = texts.map(toComparable);
  return new Set(comparable).size === comparable.length || comparable.includes("");
}

/** A list as it is stored and sent in an answer: as JSON. Null for anything else. */
export function readTextList(value: unknown): string[] | null {
  try {
    const list: unknown = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(list) ? list.map((item) => String(item ?? "").trim()) : null;
  } catch {
    return null;
  }
}

export const asTexts = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
