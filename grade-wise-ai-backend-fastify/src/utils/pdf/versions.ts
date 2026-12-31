import { seededRandom, shuffledOutOfOrder } from "../shuffle.js";
import { getPrintedMatchingColumns, optionLetter, type PrintedMatchingColumns } from "./matching-columns.js";
import type { LangLabels, PaperQuestion } from "./types.js";

/** A question exactly as one version of the paper prints it. */
export interface PrintedQuestion {
  number: number;
  type: string;
  text: string;
  marks: number;
  options: string[];
  matching?: PrintedMatchingColumns;
  /** What the answer key shows. */
  answer?: string;
  /** Place of the correct choice among `options`. */
  correctIndex?: number;
}

export interface PrintedSection {
  title: string;
  /** What the section counts for: only the questions to attempt. */
  marks: number;
  /** How many questions to answer, when students may choose. */
  attempt?: number;
  questions: PrintedQuestion[];
}

const SECTION_TYPE_ORDER = ["multiple_choice", "true_false", "fill_in_the_blank", "short_answer", "matching"];
const TYPES_WITHOUT_OPTIONS = new Set(["fill_in_the_blank", "short_answer", "matching"]);

/** Choices such as "All of the above" only make sense in last place. */
const STAYS_LAST = new RegExp(
  [
    /\b(?:all|none|both|neither) of (?:the above|these|them)\b/,
    /مذکورہ بالا|درج بالا|مندرجہ بالا|ان میں سے کوئی (?:بھی )?نہیں|یہ (?:سب|تمام)/,
    /(?:مما|ما) (?:سبق|ذكر)|جميع الإجابات/,
    /همهٔ?ی?[\s\u200c](?:موارد|گزینه)|هیچ[\s\u200c]?(?:کدام|یک)|موارد بالا/,
  ]
    .map(({ source }) => source)
    .join("|"),
  "i"
);
/** Choices such as "Both A and B" name letters, so their order must not change. */
const NAMES_LETTERS = /\b[A-F]\s*(?:and|or|&|,)\s*[A-F]\b/;

const normalize = (value: string) => value.trim().toLowerCase();

/** Removes "A.", "B)" and so on when the choices already carry their own letters. */
function stripOwnLetters(options: string[]): string[] {
  const pattern = /^\(?([A-H])[.):]\s+/i;
  const hasLetters = options.every(
    (option, index) => pattern.exec(option)?.[1]?.toUpperCase() === String.fromCharCode(65 + index)
  );
  return hasLetters && options.length > 1 ? options.map((option) => option.replace(pattern, "")) : options;
}

function getOptions(q: PaperQuestion, type: string, lbl: LangLabels): string[] {
  if (TYPES_WITHOUT_OPTIONS.has(type)) return [];
  const options = stripOwnLetters((q.options ?? []).map((option) => option.trim()));
  if (type !== "true_false") return options;
  const isPlainEnglish = options.every((option) => /^(?:true|false)$/i.test(option));
  return options.length !== 2 || isPlainEnglish ? lbl.trueFalseOptions : options;
}

/** Which choice is correct, given as its text, its letter or, for true/false, in English. */
function findCorrectOption(answer: string, options: string[], original: string[], type: string): number {
  const wanted = normalize(answer);
  for (const list of [options, original]) {
    const index = list.findIndex((option) => normalize(option) === wanted);
    if (index !== -1) return index;
  }
  if (type === "true_false") return wanted === "true" ? 0 : wanted === "false" ? 1 : -1;
  const letter = /^\(?([a-h])[.):]?$/.exec(wanted)?.[1];
  const index = letter ? letter.charCodeAt(0) - 97 : -1;
  return index < options.length ? index : -1;
}

function reorderOptions(options: string[], random: () => number): string[] {
  if (options.some((option) => NAMES_LETTERS.test(option))) return options;
  const last = options.filter((option) => STAYS_LAST.test(option));
  const rest = options.filter((option) => !STAYS_LAST.test(option));
  return [...shuffledOutOfOrder(rest, random), ...last];
}

const DIGIT = "[\\d\\u0660-\\u0669\\u06F0-\\u06F9]";
/** "3. ", "Q3:" or "سوال ۳:". Without the punctuation it may be part of the sentence, as in "Q1 profits". */
const OWN_NUMBER = new RegExp(`^(?:(?:Q|Question|سوال|السؤال)\\s*${DIGIT}+\\s*[:.)]\\s*|${DIGIT}+[:.)]\\s+)`, "i");
const OWN_MARKS = /\s*\(\s*\d+\s*(?:marks?|علامات?|علامة|نمبر|نمره)\s*\)\s*$/i;

/** Question text without a number or marks of its own, which the paper adds itself. */
export function cleanQuestionText(text: string): string {
  return text.replace(OWN_NUMBER, "").replace(OWN_MARKS, "").trim();
}

/** A fill-in question always gets a line to write on, before its full stop. */
function addMissingBlank(text: string): string {
  const hasBlank = /_{2,}|\.{4,}|…{2,}|-{4,}|\[\s*\]/.test(text);
  return hasBlank ? text : text.replace(/\s*([.۔]?)$/, " ________$1");
}

function printQuestion(q: PaperQuestion, type: string, version: number, lbl: LangLabels) {
  // The same question and version always give the same order, so the paper, its
  // preview and its answer key agree.
  const random = seededRandom(`${version}|${q.questionText}`);
  const cleaned = cleanQuestionText(q.questionText || "");
  const text = type === "fill_in_the_blank" ? addMissingBlank(cleaned) : cleaned;
  if (type === "matching") {
    const matching = getPrintedMatchingColumns(q, lbl, random);
    return { type, text, marks: q.marks, options: [], matching, answer: matching.answer };
  }

  const original = getOptions(q, type, lbl);
  const answer = q.correctAnswer?.trim() || undefined;
  const correct = answer ? findCorrectOption(answer, original, q.options ?? [], type) : -1;
  const options =
    version > 0 && type === "multiple_choice" ? reorderOptions(original, random) : original;
  if (correct === -1) return { type, text, marks: q.marks, options, answer };

  const correctText = original[correct]!;
  const correctIndex = options.indexOf(correctText);
  const letter = optionLetter(lbl, correctIndex);
  return { type, text, marks: q.marks, options, answer: `${letter}. ${correctText}`, correctIndex };
}

function sectionTitle(type: string, lbl: LangLabels): string {
  return (
    lbl.sectionTitles[type] ??
    type
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

/**
 * A choice of questions only works when some may be left out and all count the
 * same: otherwise the section would have no fixed marks.
 */
function getAttempt(marks: number[], wanted?: number): number | undefined {
  const isChoice = wanted !== undefined && wanted > 0 && wanted < marks.length;
  return isChoice && marks.every((mark) => mark === marks[0]) ? wanted : undefined;
}

/**
 * The sections of one version of a paper, one per question type. Version 0 keeps
 * the order given; the others reorder the questions in each section and the
 * choices of multiple choice questions.
 */
export function buildPaperVersion(
  questions: PaperQuestion[],
  version: number,
  lbl: LangLabels,
  attempts: Record<string, number> = {}
): PrintedSection[] {
  const byType = new Map<string, PaperQuestion[]>();
  for (const question of questions) {
    const type = (question.questionType || "multiple_choice").toLowerCase();
    byType.set(type, [...(byType.get(type) ?? []), question]);
  }
  const types = [
    ...SECTION_TYPE_ORDER.filter((type) => byType.has(type)),
    ...[...byType.keys()].filter((type) => !SECTION_TYPE_ORDER.includes(type)),
  ];

  let number = 1;
  return types.map((type) => {
    const given = byType.get(type) ?? [];
    const seed = `${version}|${given.map((question) => question.questionText).join("|")}`;
    const ordered = version > 0 ? shuffledOutOfOrder(given, seededRandom(seed)) : given;
    const marks = given.map((question) => Number(question.marks || 0));
    const attempt = getAttempt(marks, attempts[type]);
    return {
      title: sectionTitle(type, lbl),
      marks: marks.slice(0, attempt).reduce((sum, mark) => sum + mark, 0),
      attempt,
      questions: ordered.map((question) => ({
        number: number++,
        ...printQuestion(question, type, version, lbl),
      })),
    };
  });
}
