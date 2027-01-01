/** What a question type has to define. Everything else in the backend asks these, never the name of a type. */
import type { LanguageCode } from "../../../constants/languages.js";
import type { BlockMarking } from "../../../db/schema.js";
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
  pageFrom?: number | null;
  pageTo?: number | null;
}

type Fields = Record<string, unknown>;
/** Writes one example text, in the language it is for. */
export type Example = (what: string) => string;

/** What the AI is told. */
interface TypePrompt {
  /** What the list of questions says, such as "exactly 4 options". */
  size?: (block: QuestionBlockLike) => string;
  /** Whether the list says how many marks each question has. */
  showsMarks?: boolean;
  /** What `question_text` holds, when it is not simply a question. */
  text?: string;
  rule: string;
  /** The fields after `question_text`. */
  fields: (block: QuestionBlockLike, write: Example, language: PromptLanguage) => Fields;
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
  correctAnswer: unknown;
  translations?: Record<string, unknown>;
}

/**
 * How a question is printed: with choices to pick from, with the two choices of true/false, with two
 * columns, with lines to write on, or with a gap in its text.
 */
export type PaperBody = "choices" | "true_false" | "columns" | "lines" | "gap";

export interface QuestionTypeDefinition {
  /** Starts the names of its numbers in the settings, such as "multipleChoiceSeconds". */
  settingsName: string;
  /** What a new block starts with while nothing else is saved in the settings. */
  defaults: { seconds: number; marks: number };
  prompt: TypePrompt;
  paper: PaperBody;

  // ─── Writing ────────────────────────────────────────────────────────────────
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
  /** Whether an answer is right that is not the same text as the key. */
  isRight?: (correctAnswer: string, answer: string) => boolean;
  /** How many parts of an answer are right. Null when it has none, or the key is unreadable. */
  countRight?: (correctAnswer: string, answer: string) => { right: number; total: number } | null;
  /** An unreadable key is our fault, never the student's. */
  isKeyReadable?: (correctAnswer: string) => boolean;
}
