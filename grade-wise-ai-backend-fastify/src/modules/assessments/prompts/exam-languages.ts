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
  /** The two statements of an assertion and reason question. */
  assertion: string;
  reason: string;
  /** Both true and the reason explains it, both true but it does not, only the assertion true, only the reason true. */
  assertionChoices: readonly [string, string, string, string];
  /** A choice that names which of the statements I, II and III are right. */
  nameStatements: (numerals: readonly string[], isAll: boolean) => string;
}

/** "I, II and III", with the language's own comma and word for "and". */
const joinList = (items: readonly string[], comma: string, and: string): string =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(comma)}${and}${items.at(-1)}`;

export const LANGUAGE_GUIDES: Record<LanguageCode, LanguageGuide> = {
  en: {
    label: "English",
    script: "Latin",
    style: "clear, simple academic English",
    trueWord: "True",
    falseWord: "False",
    assertion: "Assertion",
    reason: "Reason",
    assertionChoices: [
      "Both are true, and the reason correctly explains the assertion.",
      "Both are true, but the reason does not explain the assertion.",
      "The assertion is true, but the reason is false.",
      "The assertion is false, but the reason is true.",
    ],
    nameStatements: (numerals, isAll) => `${joinList(numerals, ", ", " and ")}${isAll ? "" : " only"}`,
  },
  ur: {
    label: "اردو",
    script: "Arabic",
    style: "standard textbook Urdu in Urdu script (letters such as ٹ ڈ ڑ ں ے), never Roman Urdu and never Arabic or Persian sentences",
    trueWord: "درست",
    falseWord: "غلط",
    assertion: "بیان",
    reason: "وجہ",
    assertionChoices: [
      "بیان اور وجہ دونوں درست ہیں، اور وجہ بیان کی صحیح وضاحت ہے۔",
      "بیان اور وجہ دونوں درست ہیں، لیکن وجہ بیان کی صحیح وضاحت نہیں ہے۔",
      "بیان درست ہے، لیکن وجہ غلط ہے۔",
      "بیان غلط ہے، لیکن وجہ درست ہے۔",
    ],
    nameStatements: (numerals, isAll) => `${isAll ? "بیانات" : "صرف بیان"} ${joinList(numerals, "، ", " اور ")}`,
  },
  ar: {
    label: "العربية",
    script: "Arabic",
    style: "Modern Standard Arabic, never a dialect and never Urdu or Persian sentences",
    trueWord: "صواب",
    falseWord: "خطأ",
    assertion: "العبارة",
    reason: "السبب",
    assertionChoices: [
      "العبارة والسبب صحيحان، والسبب تفسير صحيح للعبارة.",
      "العبارة والسبب صحيحان، لكن السبب ليس تفسيرًا صحيحًا للعبارة.",
      "العبارة صحيحة، لكن السبب خاطئ.",
      "العبارة خاطئة، لكن السبب صحيح.",
    ],
    nameStatements: (numerals, isAll) =>
      isAll
        ? `العبارات ${joinList(numerals, " و", " و")}`
        : `${numerals.length > 1 ? "العبارتان" : "العبارة"} ${joinList(numerals, " و", " و")} فقط`,
  },
  fa: {
    label: "فارسی",
    script: "Arabic",
    style: "standard written Persian (letters such as پ چ ژ گ), never Arabic or Urdu sentences",
    trueWord: "صحیح",
    falseWord: "غلط",
    assertion: "گزاره",
    reason: "دلیل",
    assertionChoices: [
      "گزاره و دلیل هر دو درست‌اند و دلیل، توضیح درست گزاره است.",
      "گزاره و دلیل هر دو درست‌اند، اما دلیل توضیح درست گزاره نیست.",
      "گزاره درست است، اما دلیل نادرست است.",
      "گزاره نادرست است، اما دلیل درست است.",
    ],
    nameStatements: (numerals, isAll) =>
      `${isAll ? "" : "فقط "}${numerals.length > 1 ? "گزاره‌های" : "گزاره"} ${joinList(numerals, "، ", " و ")}`,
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
    "Names, formulas, code and technical terms may stay in another script when students know them so. Verses, Hadith and poetry may stay in their own language, copied letter by letter from the source; without a source, only if you know them word for word.";
  if (language !== "all") {
    return `Write everything except "reason" in ${LANGUAGE_NAMES[language]}, even if the sources or instructions are in another language: ${LANGUAGE_GUIDES[language].style}. ${keep}`;
  }
  const styles = COMBINED_ORDER.map((code) => `${LANGUAGE_NAMES[code]} (${LANGUAGE_GUIDES[code].style})`).join("; ");
  return `Write every question in four languages: ${styles}. All four say the same thing, with options and items in the same order. ${keep}`;
}
