import { reorderOptions, stripOwnLetters } from "../option-order.js";
import { seededRandom, shuffledOutOfOrder } from "../shuffle.js";
import { getPrintedMatchingColumns, type PrintedMatchingColumns } from "./matching-columns.js";
import { findCorrectOption, labelChoice, PRINT_BODY } from "./print-body.js";
import type { LangLabels, PaperQuestion } from "./types.js";
import { areFixedChoices } from "../../modules/assessments/question-types/fixed-choices.js";
import { findQuestionType, isKnownQuestionType, QUESTION_TYPE_NAMES, QUESTION_TYPES } from "../../modules/assessments/question-types/index.js";
import type { PassageText } from "../../db/schema.js";
import type { PaperBody } from "../../modules/assessments/question-types/types.js";

/** A question exactly as one version of the paper prints it. */
export interface PrintedQuestion {
  number: number;
  type: string;
  /** Undefined for a type the app does not know. */
  body: PaperBody | undefined;
  text: string;
  marks: number;
  options: string[];
  matching?: PrintedMatchingColumns;
  /** The words that fit the blanks, with some that do not. */
  wordBank?: string[];
  /** What the answer key shows. */
  answer?: string;
  /** Places of the correct choices among `options`. */
  correctIndexes?: number[];
  /** What to sort, and into which groups. */
  sorting?: { items: string[]; groups: string[] };
  /** Stands beside the line for a number. */
  unit?: string;
  /** How many words an answer may have. */
  wordLimit?: number;
}

export interface PrintedSection {
  title: string;
  /** What its questions are about. They may then be of several types. */
  passage?: PassageText;
  /** What the section counts for: only the questions to attempt. */
  marks: number;
  /** How many questions to answer, when students may choose. */
  attempt?: number;
  questions: PrintedQuestion[];
}

const getBody = (type: string) => findQuestionType(type)?.paper;

function getOptions(q: PaperQuestion, body: PaperBody | undefined, lbl: LangLabels): string[] {
  if (body === "columns" || body === "lines") return [];
  const options = stripOwnLetters((q.options ?? []).map((option) => option.trim()));
  if (body !== "true_false") return options;
  const isPlainEnglish = options.every((option) => /^(?:true|false)$/i.test(option));
  return options.length !== 2 || isPlainEnglish ? lbl.trueFalseOptions : options;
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

/** The answers of several blanks, in their order. */
function listBlankAnswers(answer: string): string {
  const { checkParts } = QUESTION_TYPES.fill_in_the_blank;
  return checkParts(answer, "")?.map(({ expected }) => expected).join(" | ") ?? answer;
}

const typeOf = ({ questionType }: PaperQuestion): string => (questionType || "multiple_choice").toLowerCase();

function printQuestion(q: PaperQuestion, type: string, version: number, lbl: LangLabels) {
  // The same question and version always give the same order, so the paper, its
  // preview and its answer key agree.
  const random = seededRandom(`${version}|${q.questionText}`);
  const body = getBody(type);
  const cleaned = cleanQuestionText(q.questionText || "");
  const text = body === "gap" ? addMissingBlank(cleaned) : cleaned;
  if (body === "columns") {
    const matching = getPrintedMatchingColumns(q, lbl, random);
    return { type, body, text, marks: q.marks, options: [], matching, answer: matching.answer };
  }

  const answer = q.correctAnswer?.trim() || undefined;
  const own = body && PRINT_BODY[body]?.(q, { version, lbl, random });
  if (own) return { type, body, text, marks: q.marks, ...own };
  if (body === "gap") {
    const words = (q.options ?? []).map((word) => word.trim()).filter(Boolean);
    return { type, body, text, marks: q.marks, options: [], answer: answer && listBlankAnswers(answer), ...(words.length > 1 && { wordBank: words }) };
  }

  const original = getOptions(q, body, lbl);
  const correct = answer ? findCorrectOption(answer, original, q.options ?? [], body) : -1;
  const options =
    version > 0 && body === "choices" && !areFixedChoices(original) ? reorderOptions(original, random) : original;
  if (correct === -1) return { type, body, text, marks: q.marks, options, answer };

  const correctText = original[correct]!;
  const correctIndex = options.indexOf(correctText);
  return { type, body, text, marks: q.marks, options, answer: labelChoice(lbl, options, correctIndex), correctIndexes: [correctIndex] };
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
 * The sections of one version of a paper: one per question type, then one per
 * passage. Version 0 keeps the order given; the others reorder the questions in
 * each section and the choices of multiple choice questions. Students choose
 * among the questions of a type, but answer all those about a passage.
 */
export function buildPaperVersion(
  questions: PaperQuestion[],
  version: number,
  lbl: LangLabels,
  attempts: Record<string, number> = {},
  passages: readonly PassageText[] = []
): PrintedSection[] {
  const byType = new Map<string, PaperQuestion[]>();
  for (const question of questions) {
    if (passages[question.passage ?? -1]) continue;
    const type = typeOf(question);
    byType.set(type, [...(byType.get(type) ?? []), question]);
  }
  const types: string[] = [
    ...QUESTION_TYPE_NAMES.filter((type) => byType.has(type)),
    ...[...byType.keys()].filter((type) => !isKnownQuestionType(type)),
  ];

  let number = 1;
  const print = (title: string, given: PaperQuestion[], wanted?: number): PrintedSection => {
    const seed = `${version}|${given.map((question) => question.questionText).join("|")}`;
    const ordered = version > 0 ? shuffledOutOfOrder(given, seededRandom(seed)) : given;
    const marks = given.map((question) => Number(question.marks || 0));
    const attempt = getAttempt(marks, wanted);
    return {
      title,
      marks: marks.slice(0, attempt).reduce((sum, mark) => sum + mark, 0),
      attempt,
      questions: ordered.map((question) => ({
        number: number++,
        ...printQuestion(question, typeOf(question), version, lbl),
        ...(question.wordLimit && { wordLimit: question.wordLimit }),
      })),
    };
  };
  return [
    ...types.map((type) => print(sectionTitle(type, lbl), byType.get(type) ?? [], attempts[type])),
    ...passages.flatMap((passage, place) => {
      const about = questions.filter((question) => question.passage === place);
      return about.length > 0 ? [{ ...print(lbl.passage, about), passage }] : [];
    }),
  ];
}
