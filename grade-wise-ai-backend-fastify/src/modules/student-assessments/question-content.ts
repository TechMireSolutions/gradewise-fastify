import {
  alignMatchingColumns,
  extractMatchingFromCorrectAnswer,
  extractMatchingFromOptions,
} from "../assessments/matching-pairs.js";
import { normalizeRubricPoints } from "../assessments/question-parsing.js";
import {
  rawCorrectAnswer,
  rawLeftItems,
  rawQuestionText,
  rawReferenceAnswer,
  rawRightItems,
  rawRubricPoints,
  type RawQuestion,
} from "../assessments/raw-question.js";
import { parseTrueFalse } from "../assessments/true-false.js";

export interface QuestionContent {
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  rubricPoints: string[] | null;
}

const normalizeChoice = (value: unknown): string =>
  String(value ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Ignores an "A)" style label, wrapping quotes and closing punctuation. */
const simplifyChoice = (value: unknown): string =>
  normalizeChoice(value)
    .replace(/^(?:option\s+)?(?:\([a-f]\)|[a-f][).:])\s*(?=\S)/, "")
    .replace(/^["'“”‘’«]+|["'“”‘’».,;:!?。،؛۔؟]+$/g, "")
    .trim();

/**
 * Finds the option an AI answer key means and returns its exact text, because
 * grading compares the key with the option the student picked. Accepts the
 * option text, the text with a label or stray punctuation, or only a letter.
 * Returns null when no option, or more than one, fits.
 */
export function resolveChoiceKey(options: readonly unknown[], rawKey: unknown): string | null {
  for (const normalize of [normalizeChoice, simplifyChoice]) {
    const key = normalize(rawKey);
    if (!key) continue;
    const matches = options.filter((option) => normalize(option) === key);
    if (matches.length > 1) return null;
    if (matches.length === 1) return String(matches[0]).trim();
  }

  const letter = normalizeChoice(rawKey).match(/^(?:option\s+)?\(?([a-f])[).:]?$/)?.[1];
  const option = letter ? options[letter.charCodeAt(0) - 97] : undefined;
  return option == null ? null : String(option).trim() || null;
}

/**
 * Converts one raw AI question into the content stored for an exam. Returns
 * null when it cannot be answered or graded fairly (placeholder, no text, no
 * answer key, unreadable True/False key, missing options or pairs, a key that
 * fits no single option), so the
 * caller can request a replacement instead of showing it to a student.
 */
export function toQuestionContent(raw: unknown, questionType: string): QuestionContent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const q = raw as RawQuestion;
  if (q["is_placeholder"] === true) return null;

  const questionText = String(rawQuestionText(q) ?? "").trim();
  if (!questionText) return null;

  const rawAnswer = rawCorrectAnswer(q) ?? rawReferenceAnswer(q);
  const rubricPoints = normalizeRubricPoints(rawRubricPoints(q)) ?? null;
  const rawOptions = Array.isArray(q["options"]) ? (q["options"] as string[]) : null;

  if (questionType === "matching") {
    const embedded =
      extractMatchingFromOptions(q["options"]) ?? extractMatchingFromCorrectAnswer(rawAnswer);
    const aligned = alignMatchingColumns(
      rawLeftItems(q) ?? embedded?.leftItems,
      rawRightItems(q) ?? embedded?.rightItems,
      rawAnswer
    );
    const { leftItems, rightItems } = aligned;
    const correctAnswer = String(aligned.correctAnswer ?? rawAnswer ?? "").trim();
    if (leftItems.length === 0 || rightItems.length === 0 || !correctAnswer) return null;
    return {
      questionText,
      options: [JSON.stringify({ leftItems, rightItems })],
      correctAnswer,
      rubricPoints,
    };
  }

  if (questionType === "true_false") {
    const answer = parseTrueFalse(rawAnswer);
    if (answer === null) return null;
    // Stored canonically so grading never depends on the exam language.
    return { questionText, options: rawOptions, correctAnswer: answer ? "True" : "False", rubricPoints };
  }

  const correctAnswer = String(rawAnswer ?? "").trim();
  if (!correctAnswer) return null;
  if (questionType === "multiple_choice") {
    if (!rawOptions || rawOptions.length < 2) return null;
    const choice = resolveChoiceKey(rawOptions, rawAnswer);
    return choice === null
      ? null
      : { questionText, options: rawOptions, correctAnswer: choice, rubricPoints };
  }
  return { questionText, options: rawOptions, correctAnswer, rubricPoints };
}
