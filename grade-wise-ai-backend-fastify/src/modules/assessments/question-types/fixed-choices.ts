/** The choices that the app writes itself. Their order has a meaning, so nothing may mix them. */
import type { LanguageCode } from "../../../constants/languages.js";
import { combineInline, LANGUAGE_GUIDES } from "../prompts/exam-languages.js";

export const NUMERALS = ["I", "II", "III"] as const;

/** Every choice of statements that can be right, from one to all. Each is a list of places in `NUMERALS`. */
export const STATEMENT_SETS: ReadonlyArray<readonly number[]> = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];

export const assertionChoices = (language: LanguageCode): readonly string[] => LANGUAGE_GUIDES[language].assertionChoices;

export const statementChoice = (language: LanguageCode, places: readonly number[]): string =>
  LANGUAGE_GUIDES[language].nameStatements(
    places.map((place) => NUMERALS[place] ?? ""),
    places.length === NUMERALS.length
  );

const inEveryLanguage = (write: (code: LanguageCode) => string): string[] => [
  ...(Object.keys(LANGUAGE_GUIDES) as LanguageCode[]).map(write),
  combineInline(write),
];
const FIXED = new Set([
  ...[0, 1, 2, 3].flatMap((place) => inEveryLanguage((code) => assertionChoices(code)[place] ?? "")),
  ...STATEMENT_SETS.flatMap((places) => inEveryLanguage((code) => statementChoice(code, places))),
]);

export const areFixedChoices = (options: readonly string[]): boolean =>
  options.length > 1 && options.every((option) => FIXED.has(option.trim()));
