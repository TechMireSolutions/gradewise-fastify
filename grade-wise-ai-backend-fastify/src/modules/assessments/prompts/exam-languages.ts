/** What the AI is told about each exam language. The rules themselves are always in English. */
import { LANGUAGE_CODES, LANGUAGE_NAMES, type LanguageCode } from "../../../constants/languages.js";

/** `all` writes every question in four languages at once, for reading and printing. */
export type PromptLanguage = "all" | LanguageCode;

interface LanguageGuide {
  /** Marks the language's line in a question written in all four languages. */
  label: string;
  script: "Latin" | "Arabic";
  style: string;
  trueWord: string;
  falseWord: string;
}

export const LANGUAGE_GUIDES: Record<LanguageCode, LanguageGuide> = {
  en: {
    label: "English",
    script: "Latin",
    style: "clear, simple academic English",
    trueWord: "True",
    falseWord: "False",
  },
  ur: {
    label: "اردو",
    script: "Arabic",
    style: "standard textbook Urdu in Urdu script (letters such as ٹ ڈ ڑ ں ے), never Roman Urdu and never Arabic or Persian sentences",
    trueWord: "درست",
    falseWord: "غلط",
  },
  ar: {
    label: "العربية",
    script: "Arabic",
    style: "Modern Standard Arabic, never a dialect and never Urdu or Persian sentences",
    trueWord: "صواب",
    falseWord: "خطأ",
  },
  fa: {
    label: "فارسی",
    script: "Arabic",
    style: "standard written Persian (letters such as پ چ ژ گ), never Arabic or Urdu sentences",
    trueWord: "صحیح",
    falseWord: "غلط",
  },
};

/** The order of the languages in a question written in all four. */
export const COMBINED_ORDER = ["ur", "en", "ar", "fa"] as const satisfies readonly LanguageCode[];

export function normalizeLang(lang?: string): PromptLanguage {
  const wanted = lang?.toLowerCase() ?? "";
  if (wanted.includes("farsi")) return "fa";
  return (
    LANGUAGE_CODES.find((code) => wanted === code || wanted.includes(LANGUAGE_NAMES[code].toLowerCase())) ?? "all"
  );
}

/** "Urdu", or "Urdu, English, Arabic and Persian". */
export function languageName(language: PromptLanguage): string {
  if (language !== "all") return LANGUAGE_NAMES[language];
  const names = COMBINED_ORDER.map((code) => LANGUAGE_NAMES[code]);
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** One text in all four languages, in the form that the preview and the printed paper read. */
export const combineLines = (write: (code: LanguageCode) => string): string =>
  COMBINED_ORDER.map((code) => `[${LANGUAGE_GUIDES[code].label}] ${write(code)}`).join("\n");
export const combineInline = (write: (code: LanguageCode) => string): string =>
  COMBINED_ORDER.map((code) => `[${code.toUpperCase()}] ${write(code)}`).join(" | ");

/** The two choices of a true/false question, true first. */
export function trueFalseOptions(language: PromptLanguage): [string, string] {
  const codes = language === "all" ? COMBINED_ORDER : [language];
  return [
    codes.map((code) => LANGUAGE_GUIDES[code].trueWord).join(" / "),
    codes.map((code) => LANGUAGE_GUIDES[code].falseWord).join(" / "),
  ];
}

export function describeLanguage(language: PromptLanguage): string {
  const keep =
    "Names, formulas, code and technical terms that students know in another script may stay as they are.";
  if (language !== "all") {
    return `Write everything a student or teacher reads in ${LANGUAGE_NAMES[language]}: ${LANGUAGE_GUIDES[language].style}. If the sources or instructions are in another language, still write in ${LANGUAGE_NAMES[language]}. ${keep}`;
  }
  const styles = COMBINED_ORDER.map((code) => `${LANGUAGE_NAMES[code]} (${LANGUAGE_GUIDES[code].style})`).join("; ");
  return `Write every question in four languages, always in this order: ${styles}. All four say the same thing. Follow the labels in the example reply exactly, and give each language by itself in "translations". ${keep}`;
}
