import { alignMatchingColumns } from "../assessments/matching-pairs.js";
import { normalizeRubricPoints } from "../assessments/question-generation.js";
import { parseTrueFalse } from "../assessments/true-false.js";

export interface QuestionContent {
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  rubricPoints: string[] | null;
}

export function extractMatchingFromOptions(rawOptions: unknown): {
  leftItems?: unknown;
  rightItems?: unknown;
} | null {
  const candidates = Array.isArray(rawOptions)
    ? rawOptions
    : rawOptions != null
      ? [rawOptions]
      : [];
  for (const item of candidates) {
    let parsed: unknown = item;
    if (typeof item === "string") {
      try {
        parsed = JSON.parse(item);
      } catch {
        continue;
      }
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      const leftItems = obj["leftItems"] ?? obj["left_items"] ?? obj["left"];
      const rightItems = obj["rightItems"] ?? obj["right_items"] ?? obj["right"];
      if (Array.isArray(leftItems) || Array.isArray(rightItems)) {
        return { leftItems, rightItems };
      }
    }
  }
  return null;
}

export function extractMatchingFromCorrectAnswer(rawAnswer: unknown): {
  leftItems: string[];
  rightItems: string[];
} | null {
  if (!rawAnswer) return null;
  let parsed: unknown = rawAnswer;
  if (typeof rawAnswer === "string") {
    const trimmed = rawAnswer.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (Array.isArray(parsed)) {
    const leftItems: string[] = [];
    const rightItems: string[] = [];
    for (const entry of parsed) {
      if (Array.isArray(entry) && entry.length >= 2) {
        leftItems.push(String(entry[0]));
        rightItems.push(String(entry[1]));
      }
    }
    return leftItems.length > 0 ? { leftItems, rightItems } : null;
  }
  if (parsed && typeof parsed === "object") {
    const entries = Object.entries(parsed as Record<string, unknown>).filter(
      ([k, v]) => k.trim() && v != null && typeof v !== "object"
    );
    if (entries.length > 0) {
      return {
        leftItems: entries.map(([k]) => k.trim()),
        rightItems: entries.map(([, v]) => String(v).trim()),
      };
    }
  }
  return null;
}

/**
 * Converts one raw AI question into the content stored for an exam. Returns
 * null when it cannot be answered or graded fairly (placeholder, no text, no
 * answer key, unreadable True/False key, missing options or pairs), so the
 * caller can request a replacement instead of showing it to a student.
 */
export function toQuestionContent(raw: unknown, questionType: string): QuestionContent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const q = raw as Record<string, unknown>;
  if (q["is_placeholder"] === true) return null;

  const questionText = String(
    q["question_text"] ?? q["questionText"] ?? q["question"] ?? ""
  ).trim();
  if (!questionText) return null;

  const rawAnswer =
    q["correct_answer"] ?? q["correctAnswer"] ?? q["referenceAnswer"] ?? q["reference_answer"];
  const rubricPoints = normalizeRubricPoints(q["rubricPoints"] ?? q["rubric_points"]) ?? null;
  const rawOptions = Array.isArray(q["options"]) ? (q["options"] as string[]) : null;

  if (questionType === "matching") {
    const embedded =
      extractMatchingFromOptions(q["options"]) ?? extractMatchingFromCorrectAnswer(rawAnswer);
    const aligned = alignMatchingColumns(
      q["left_items"] ?? q["leftItems"] ?? q["columnA"] ?? q["left"] ?? embedded?.leftItems,
      q["right_items"] ?? q["rightItems"] ?? q["columnB"] ?? q["right"] ?? embedded?.rightItems,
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
  if (questionType === "multiple_choice" && (rawOptions?.length ?? 0) < 2) return null;
  return { questionText, options: rawOptions, correctAnswer, rubricPoints };
}
