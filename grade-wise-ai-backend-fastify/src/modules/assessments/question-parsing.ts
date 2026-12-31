/** Turns AI replies into questions that match the assessment's blocks. */
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { alignMatchingColumns } from "./matching-pairs.js";
import {
  rawRubricPoints,
  rawCorrectAnswer,
  rawLeftItems,
  rawRightItems,
  rawReferenceAnswer,
  rawChunkId,
  rawQuestionText,
} from "./raw-question.js";
import type { QuestionBlockLike } from "./question-prompts.js";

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

export function parseQuestionsFromAI(raw: string, _questionType: string): object[] {
  try {
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch?.[0]) return [];
    const parsed: unknown = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const record = item as Record<string, unknown>;
      const rubricPoints = normalizeRubricPoints(rawRubricPoints(record));
      return rubricPoints ? { ...record, rubricPoints } : record;
    }) as object[];
  } catch {
    return [];
  }
}

export function parseUnifiedAssignmentQuestionsFromAI(raw: string, blocks: QuestionBlockLike[]): object[] {
  let extractedQuestions: Array<Record<string, unknown>> = [];
  try {
    const trimmed = raw.trim();
    // 1. Try parsing JSON object with "questions" array
    const objMatch = trimmed.match(/\{[\s\S]*\}/);
    if (objMatch?.[0]) {
      const parsedObj = JSON.parse(objMatch[0]);
      if (Array.isArray(parsedObj.questions)) {
        extractedQuestions = parsedObj.questions;
      }
    }
    // 2. If no questions array in object, try parsing JSON array directly
    if (extractedQuestions.length === 0) {
      const arrMatch = trimmed.match(/\[[\s\S]*\]/);
      if (arrMatch?.[0]) {
        extractedQuestions = JSON.parse(arrMatch[0]);
      }
    }
  } catch (err) {
    console.error("[UnifiedPromptParser] Error parsing AI response JSON:", err);
  }

  return normalizeQuestionsForBlocks(extractedQuestions, blocks);
}

/**
 * Maps raw AI question objects (in question order) onto the configured blocks,
 * guaranteeing correct types, marks and durations. Missing entries become
 * placeholder questions.
 */
export function normalizeQuestionsForBlocks(
  extractedQuestions: Array<Record<string, unknown> | null | undefined>,
  blocks: QuestionBlockLike[]
): object[] {
  // Map extracted questions to blocks guaranteeing correct types, marks, and durations
  const finalQuestions: Array<Record<string, unknown>> = [];
  let questionPointer = 0;

  for (const block of blocks) {
    const count = block.questionCount || 1;
    for (let i = 0; i < count; i++) {
      let q = extractedQuestions[questionPointer];
      questionPointer++;

      if (!q || typeof q !== "object") {
        q = {
          question_text: `Question ${finalQuestions.length + 1} (${block.questionType})`,
          question_type: block.questionType,
          options: block.questionType === "multiple_choice" ? ["Option A", "Option B", "Option C", "Option D"] : undefined,
          correct_answer: block.questionType === "true_false" ? "True" : "Model answer",
          is_placeholder: true,
        };
      }

      const isMatching = block.questionType === "matching";
      const correctAnswer = rawCorrectAnswer(q);
      const aligned = isMatching
        ? alignMatchingColumns(rawLeftItems(q), rawRightItems(q), correctAnswer)
        : null;
      const leftItems = aligned?.leftItems ?? [];
      const rightItems = aligned?.rightItems ?? [];
      const correctAnswerValue = aligned?.correctAnswer ?? correctAnswer;

      const reference = rawReferenceAnswer(q);
      const referenceAnswer = typeof reference === "string" ? reference : undefined;
      const rubricPoints = normalizeRubricPoints(rawRubricPoints(q));
      const chunkIdRaw = rawChunkId(q);
      const chunkId = typeof chunkIdRaw === "string" ? chunkIdRaw : undefined;
      const questionText = String(rawQuestionText(q) ?? `Question ${finalQuestions.length + 1}`);

      const isPlaceholder =
        q["is_placeholder"] === true ||
        !String(rawQuestionText(q) ?? "").trim();

      const translations =
        q["translations"] && typeof q["translations"] === "object"
          ? isMatching
            ? Object.fromEntries(
                Object.entries(q["translations"] as Record<string, unknown>).map(([lang, value]) => {
                  if (!value || typeof value !== "object") return [lang, value];
                  const entry = value as Record<string, unknown>;
                  const alignedTranslation = alignMatchingColumns(
                    rawLeftItems(entry) ?? leftItems,
                    rawRightItems(entry) ?? rightItems,
                    rawCorrectAnswer(entry)
                  );
                  return [
                    lang,
                    {
                      ...entry,
                      left_items: alignedTranslation.leftItems,
                      right_items: alignedTranslation.rightItems,
                      ...(alignedTranslation.correctAnswer
                        ? { correct_answer: alignedTranslation.correctAnswer }
                        : {}),
                    },
                  ];
                })
              )
            : (q["translations"] as Record<string, unknown>)
          : undefined;

      finalQuestions.push({
        question_order: finalQuestions.length + 1,
        question_type: block.questionType,
        ...(block.id ? { block_id: block.id } : {}),
        question_text: questionText,
        // Lets exam generation reject entries the AI never actually wrote.
        ...(isPlaceholder ? { is_placeholder: true } : {}),
        options: isMatching && leftItems.length > 0 && rightItems.length > 0
          ? [JSON.stringify({ leftItems, rightItems })]
          : Array.isArray(q["options"])
            ? (q["options"] as string[])
            : undefined,
        left_items: leftItems.length > 0 ? leftItems : undefined,
        right_items: rightItems.length > 0 ? rightItems : undefined,
        correct_answer: String(correctAnswerValue ?? referenceAnswer ?? ""),
        ...(referenceAnswer !== undefined ? { referenceAnswer } : {}),
        ...(rubricPoints ? { rubricPoints } : {}),
        ...(chunkId ? { chunkId } : {}),
        translations,
        positive_marks: block.positiveMarks ?? QUESTION_BLOCK_DEFAULTS.positiveMarks,
        negative_marks: block.negativeMarks ?? QUESTION_BLOCK_DEFAULTS.negativeMarks,
        duration_per_question: block.durationPerQuestion ?? QUESTION_BLOCK_DEFAULTS.durationPerQuestion,
      });
    }
  }

  return finalQuestions;
}
