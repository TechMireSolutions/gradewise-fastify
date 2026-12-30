/** Exam languages, and their English names as used in AI prompts. */
export const LANGUAGE_NAMES = {
  en: "English",
  ur: "Urdu",
  ar: "Arabic",
  fa: "Persian",
} as const;

export type LanguageCode = keyof typeof LANGUAGE_NAMES;

export const LANGUAGE_CODES = ["en", "ur", "ar", "fa"] as const satisfies readonly LanguageCode[];
