/** An answer without the differences that do not matter: capital letters, outer spaces and quotation marks. */
export function normalizeAnswerText(value) {
  return String(value ?? "")
    .trim()
    .replace(/\\"/g, '"')
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .trim()
    .toLowerCase();
}

/** What "true" and "false" are stored as in old and new exams, in every exam language. */
export const TRUE_WORDS = new Set([
  "true", "yes", "correct", "right", "ا", "درست", "صحیح", "صحيح", "صواب",
]);
export const FALSE_WORDS = new Set([
  "false", "no", "incorrect", "wrong", "ب", "غلط", "نادرست", "خطأ", "خاطئ",
]);
