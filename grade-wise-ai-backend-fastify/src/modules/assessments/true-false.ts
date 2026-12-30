/**
 * Multilingual True/False parsing (English, Urdu, Arabic, Persian). AI models
 * may return localized answer keys while the exam UI always submits
 * "true"/"false", so both sides must resolve to a boolean before comparing.
 */
const TRUE_WORDS = [
  "true", "yes", "correct", "right", "ا",
  "درست", "صحیح", "صحيح", "صح", "صواب", "سچ", "ہاں", "جی ہاں", "نعم", "بله", "بلی", "آری",
];
const FALSE_WORDS = [
  "false", "no", "incorrect", "wrong", "ب",
  "غلط", "نادرست", "خطأ", "خاطئ", "خاطئة", "جھوٹ", "نہیں", "جی نہیں", "لا", "خیر", "نه", "اشتباه",
  "غير صحيح", "غیر صحیح", "غیر درست",
];

/** Unifies Arabic-script letter variants and strips diacritics and symbols. */
function normalizeWord(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640\u200B-\u200F]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ةہ]/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const TRUE_SET = new Set(TRUE_WORDS.map(normalizeWord));
const FALSE_SET = new Set(FALSE_WORDS.map(normalizeWord));

/**
 * Returns the boolean meaning of an answer, or null when it is not recognized.
 * Combined labels such as "True / درست / صواب" resolve when all parts agree.
 */
export function parseTrueFalse(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return null;

  const parts = value.split(/[/|]/).map(normalizeWord).filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.every((part) => TRUE_SET.has(part))) return true;
  if (parts.every((part) => FALSE_SET.has(part))) return false;
  return null;
}
