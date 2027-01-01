/** Turns AI replies into questions that match the assessment's blocks. */
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { findQuestionType, wordLimitOf } from "./question-types/index.js";
import type { ListedParts, QuestionBlockLike } from "./question-types/types.js";
import {
  rawCorrectAnswer,
  rawQuestionText,
  rawReferenceAnswer,
  rawRubricPoints,
  type RawQuestion,
} from "./raw-question.js";

const MAX_RUBRIC_POINTS = 10;

/**
 * Normalizes rubricPoints from either camelCase or snake_case AI output.
 * Returns a clean, deduplicated array of concise criteria, or undefined.
 */
export function normalizeRubricPoints(value: unknown): string[] | undefined {
  let source: unknown[];
  if (Array.isArray(value)) {
    source = value;
  } else if (typeof value === "string") {
    source = value.split(/\r?\n/);
  } else {
    return undefined;
  }

  const points: string[] = [];
  const seen = new Set<string>();
  for (const item of source) {
    if (points.length >= MAX_RUBRIC_POINTS) break;
    if (typeof item !== "string") continue;
    const cleaned = item
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^(?:[-•*]|\d+[.)])\s+/, "")
      .trim()
      .slice(0, 240);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    points.push(cleaned);
  }
  return points.length > 0 ? points : undefined;
}

/** The parts of most types: options as they are, and the answer. */
const listPlainParts = (q: RawQuestion): ListedParts => ({
  ...(Array.isArray(q["options"]) && { options: q["options"] as string[] }),
  correctAnswer: rawCorrectAnswer(q),
  ...(q["translations"] && typeof q["translations"] === "object"
    ? { translations: q["translations"] as Record<string, unknown> }
    : {}),
});

/**
 * Maps raw AI question objects (in question order) onto the configured blocks,
 * guaranteeing correct types, marks and durations. Missing entries become
 * placeholder questions.
 */
export function normalizeQuestionsForBlocks(
  extractedQuestions: Array<Record<string, unknown> | null | undefined>,
  blocks: QuestionBlockLike[]
): object[] {
  const finalQuestions: Array<Record<string, unknown>> = [];
  let questionPointer = 0;

  for (const block of blocks) {
    const type = findQuestionType(block.questionType);
    const count = block.questionCount || 1;
    const wordLimit = wordLimitOf(block);
    for (let i = 0; i < count; i++) {
      let q = extractedQuestions[questionPointer];
      questionPointer++;

      if (!q || typeof q !== "object") {
        q = {
          question_text: `Question ${finalQuestions.length + 1} (${block.questionType})`,
          question_type: block.questionType,
          options: type?.placeholder?.options,
          correct_answer: type?.placeholder?.correctAnswer ?? "Model answer",
          is_placeholder: true,
        };
      }

      const { options, leftItems, rightItems, extraItems, correctAnswer, translations } = (type?.list ?? listPlainParts)(q);
      const reference = rawReferenceAnswer(q);
      const referenceAnswer = typeof reference === "string" ? reference : undefined;
      const rubricPoints = normalizeRubricPoints(rawRubricPoints(q));
      const questionText = String(rawQuestionText(q) ?? `Question ${finalQuestions.length + 1}`);

      const isPlaceholder =
        q["is_placeholder"] === true ||
        !String(rawQuestionText(q) ?? "").trim();

      finalQuestions.push({
        question_order: finalQuestions.length + 1,
        question_type: block.questionType,
        ...(block.id ? { block_id: block.id } : {}),
        ...(typeof block.passage === "number" && { passage: block.passage }),
        question_text: questionText,
        // Lets exam generation reject entries the AI never actually wrote.
        ...(isPlaceholder ? { is_placeholder: true } : {}),
        options,
        left_items: leftItems?.length ? leftItems : undefined,
        right_items: rightItems?.length ? rightItems : undefined,
        ...(extraItems?.length && { extra_items: extraItems }),
        correct_answer: String(correctAnswer ?? referenceAnswer ?? ""),
        ...(referenceAnswer !== undefined ? { referenceAnswer } : {}),
        ...(rubricPoints ? { rubricPoints } : {}),
        translations,
        positive_marks: block.positiveMarks ?? QUESTION_BLOCK_DEFAULTS.positiveMarks,
        negative_marks: block.negativeMarks ?? QUESTION_BLOCK_DEFAULTS.negativeMarks,
        duration_per_question: block.durationPerQuestion ?? QUESTION_BLOCK_DEFAULTS.durationPerQuestion,
        ...(wordLimit !== null && { word_limit: wordLimit }),
      });
    }
  }

  return finalQuestions;
}
