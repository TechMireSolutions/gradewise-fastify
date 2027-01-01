import { normalizeRubricPoints } from "../assessments/question-parsing.js";
import { findQuestionType } from "../assessments/question-types/index.js";
import type { QuestionContent } from "../assessments/question-types/types.js";
import { readWritten } from "../assessments/question-types/written-answer.js";
import {
  rawCorrectAnswer,
  rawQuestionText,
  rawReferenceAnswer,
  rawRubricPoints,
  type RawQuestion,
} from "../assessments/raw-question.js";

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

  const reply = {
    questionText,
    rawAnswer: rawCorrectAnswer(q) ?? rawReferenceAnswer(q),
    options: Array.isArray(q["options"]) ? (q["options"] as string[]) : null,
    rubricPoints: normalizeRubricPoints(rawRubricPoints(q)) ?? null,
  };
  return (findQuestionType(questionType)?.read ?? readWritten)(reply, q);
}
