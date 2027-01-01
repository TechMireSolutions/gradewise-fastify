/** What a question type has to define. Everything else in the backend asks these, never the name of a type. */
import type { LanguageCode } from "../../../constants/languages.js";
import type { BlockMarking, BlockSettings } from "../../../db/schema.js";
import type { PromptLanguage } from "../prompts/exam-languages.js";
import type { RawQuestion } from "../raw-question.js";

export interface QuestionBlockLike {
  id?: number | null;
  questionType: string;
  questionCount: number;
  durationPerQuestion?: number | null;
  numOptions?: number | null;
  leftCount?: number | null;
  rightCount?: number | null;
  positiveMarks?: string | number | null;
  negativeMarks?: string | number | null;
  instructions?: string | null;
  marking?: BlockMarking | null;
  difficulty?: string | null;
  thinkingLevel?: string | null;
  settings?: BlockSettings | null;
  pageFrom?: number | null;
  pageTo?: number | null;
  /** The place of the passage it is about. */
  passage?: number | null;
}

type Fields = Record<string, unknown>;
/** Writes one example text, in the language it is for. */
export type Example = (what: string) => string;

/** What the AI is told about the questions of one block. */
export interface TypePrompt {
  /** The form the questions have, when a type has several. It stands beside the type's name. */
  style?: string;
  /** What the list of questions says, such as "exactly 4 options". */
  size?: string;
  /** Whether the list says how many marks each question has. */
  showsMarks?: boolean;
  /** What `question_text` holds, when it is not simply a question. */
  text?: string;
  rule: string;
  /** The fields after `question_text`. */
  fields: (write: Example, language: PromptLanguage) => Fields;
  /** Fields that are the same in every language, so that they are written only once. */
  shared?: Fields;
}

/** Before the answer on purpose: working it out first makes the answer more often right. */
export const REASON = { reason: "<why this answer is right, in English>" };

export const exampleList = (count: number, write: (n: number) => string): string[] =>
  Array.from({ length: count }, (_, i) => write(i + 1));

/** A question as an exam keeps it. */
export interface QuestionContent {
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  rubricPoints: string[] | null;
}

/** What was already read of a reply, whatever its type. */
export interface ReadReply extends Omit<QuestionContent, "correctAnswer"> {
  rawAnswer: unknown;
}

/** Reads and joins the four languages of one question. */
export interface Translations {
  own: (code: LanguageCode) => RawQuestion;
  text: (read: (own: RawQuestion) => unknown) => string;
  lists: (read: (own: RawQuestion) => unknown) => string[];
}

/** The parts of a question that a preview and a paper add to its text. */
export interface ListedParts {
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
  /** Items of the second column that fit nothing. */
  extraItems?: string[];
  correctAnswer: unknown;
  translations?: Record<string, unknown>;
}

/**
 * How a question is printed: with choices to pick one or several from, with the two choices of true/false,
 * with two columns, with lines to write on, with a gap in its text, with items to number, with a table to
 * sort items into, or with a line for one number.
 */
export type PaperBody = "choices" | "checkboxes" | "true_false" | "columns" | "lines" | "gap" | "order" | "groups" | "number";

/** How much of an answer is right. */
export interface RightCount {
  right: number;
  total: number;
  /** The part of the marks it earns, from 0 to 1, when that is not simply `right` of `total`. */
  share?: number;
}

/** One part of an answer, such as one blank. Each part earns an equal share of the marks. */
export interface AnswerPart {
  /** What is right there. */
  expected: string;
  result: "right" | "wrong" | "empty";
}

export interface QuestionTypeDefinition {
  /** Starts the names of its numbers in the settings, such as "multipleChoiceSeconds". */
  settingsName: string;
  /** What a new block starts with while nothing else is saved in the settings. */
  defaults: { seconds: number; marks: number };
  /** The most time one question may have, when 10 minutes are too short. */
  maxSeconds?: number;
  prompt: (block: QuestionBlockLike) => TypePrompt;
  paper: PaperBody;
  /** The settings of a block that this type has. */
  settings?: readonly (keyof BlockSettings)[];
  /** The fewest choices a question can have. */
  minOptions?: number;

  // ─── Writing ────────────────────────────────────────────────────────────────
  /**
   * Adds what the app writes itself, in one language. Every language gets the same random numbers.
   * A question that cannot be completed loses its text, and is asked for again.
   */
  complete?: (question: RawQuestion, block: QuestionBlockLike, language: LanguageCode, random: () => number) => RawQuestion;
  /** The question to keep, or null when it cannot be answered or graded fairly. */
  read: (reply: ReadReply, question: RawQuestion) => QuestionContent | null;
  /** Whether it has as many parts as the block asks for. */
  hasAskedSize?: (question: RawQuestion, block: QuestionBlockLike) => boolean;
  /** Whether the four languages of a question agree on its answer. */
  hasAgreedKey?: (question: RawQuestion) => boolean;
  /** The last change before it is kept. */
  finish?: (question: RawQuestion, language: PromptLanguage, random: () => number) => RawQuestion;
  /** What the four languages become together, besides the question's text. */
  combine: (translations: Translations) => RawQuestion;
  /** Its parts for previews and papers, when they are more than options and an answer. */
  list?: (question: RawQuestion) => ListedParts;
  /** Stands in a question that the AI did not write. */
  placeholder?: Pick<ListedParts, "options" | "correctAnswer">;

  // ─── Answering and marking ──────────────────────────────────────────────────
  /** The options as a student may see them, when the stored ones would give the answer away. */
  toStudentOptions?: (question: Pick<QuestionContent, "options" | "correctAnswer">) => string[] | null;
  /** The one marking setting it has, beside marks and penalty. */
  marking?: keyof BlockMarking;
  /** Students write the answer in their own words, so the AI marks what is not an exact match. */
  isWritten?: boolean;
  /**
   * How many words of an answer are marked. Only long answers have a limit. Questions keep it, and it
   * is what makes an answer one that is marked twice and that a teacher may review.
   */
  wordLimit?: (settings?: BlockSettings | null) => number;
  /** Whether students choose from words given with this question, which needs no AI after all. */
  hasWordBank?: (options: readonly string[], correctAnswer: string) => boolean;
  /** The parts of an answer that earn marks one by one. Null when the answer is one whole. */
  checkParts?: (correctAnswer: string, answer: string) => AnswerPart[] | null;
  /** Whether an answer is right that is not the same text as the key. */
  isRight?: (correctAnswer: string, answer: string, marking?: BlockMarking | null) => boolean;
  /** How many parts of an answer are right. Null when it has none, or the key is unreadable. */
  countRight?: (correctAnswer: string, answer: string, options?: readonly string[] | null) => RightCount | null;
  /** Whether an answer is empty although it has some text, such as an empty list. */
  isBlank?: (answer: string) => boolean;
  /** An unreadable key is our fault, never the student's. */
  isKeyReadable?: (correctAnswer: string) => boolean;
}
