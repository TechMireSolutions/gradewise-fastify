import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  questionBlocks,
  type GeneratedQuestion,
} from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { NotFoundError } from "../../utils/errors.js";
import { generateContent, mapLanguageCode } from "../../ai/generate.js";
import {
  gatherAssessmentContext,
  countTotalQuestions,
  buildBlockPrompt,
  parseQuestionsFromAI,
  buildUnifiedAssignmentPrompt,
  parseUnifiedAssignmentQuestionsFromAI,
  normalizeRubricPoints,
} from "../assessments/question-generation.js";
import { alignMatchingColumns } from "../assessments/matching-pairs.js";
import {
  buildPageQuestionPrompts,
  generateQuestionsPerPage,
} from "../assessments/page-question-generation.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";

function extractMatchingFromOptions(rawOptions: unknown): {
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

function extractMatchingFromCorrectAnswer(rawAnswer: unknown): {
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

export function createFallbackQuestion(questionType: string, index: number) {
  return {
    question_text: `Question ${index} (generation failed)`,
    question_type: questionType,
    options:
      questionType === "multiple_choice"
        ? ["Option A", "Option B", "Option C", "Option D"]
        : undefined,
    correct_answer: questionType === "true_false" ? "True" : "N/A",
  };
}

export function sanitizeQuestion(q: GeneratedQuestion) {
  let options = q.options;
  if (q.questionType === "matching" && !extractMatchingFromOptions(options)) {
    const fromAnswer = extractMatchingFromCorrectAnswer(q.correctAnswer);
    if (fromAnswer) {
      options = [JSON.stringify(fromAnswer)];
    }
  }
  return {
    id: q.id,
    questionOrder: q.questionOrder,
    questionType: q.questionType,
    questionText: q.questionText,
    options,
    durationPerQuestion: q.durationPerQuestion,
    positiveMarks: q.positiveMarks,
    negativeMarks: q.negativeMarks,
  };
}

export async function generateQuestionsForAttempt(input: {
  attemptId: number;
  assessmentId: number;
  language: string;
}): Promise<void> {
  const { attemptId, assessmentId, language } = input;

  let blocks = await db
    .select()
    .from(questionBlocks)
    .where(eq(questionBlocks.assessmentId, assessmentId));

  if (blocks.length === 0) {
    const [defaultBlock] = await db
      .insert(questionBlocks)
      .values({
        assessmentId,
        questionType: "multiple_choice",
        questionCount: 10,
        durationPerQuestion: 60,
        numOptions: 4,
        positiveMarks: "1",
        negativeMarks: "0.25",
      })
      .returning();
    if (defaultBlock) blocks = [defaultBlock];
  }

  const assessment = await db
    .select()
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!assessment[0]) throw new NotFoundError("Assessment");

  const ephemeralProvider = await getInstructorEphemeralProvider(
    assessment[0].instructorId
  );
  const context = await gatherAssessmentContext(
    assessmentId,
    countTotalQuestions(blocks),
    ephemeralProvider ?? undefined
  );
  const langLabel = mapLanguageCode(language);
  const instructorPrompt = assessment[0].prompt ?? "";

  let orderIndex = 0;
  const rows: Array<typeof generatedQuestions.$inferInsert> = [];

  let parsedQuestions: Array<Record<string, unknown> | null> = [];

  if (context.assignments.length > 0) {
    // PDF sources: batched AI calls, one labeled chunk per question.
    try {
      const pagePrompts = buildPageQuestionPrompts(
        blocks,
        context.assignments,
        instructorPrompt,
        language,
        langLabel
      );
      parsedQuestions = await generateQuestionsPerPage(pagePrompts, {
        ephemeralProvider: ephemeralProvider ?? undefined,
      });
    } catch (error) {
      console.warn("[AssignmentGeneration] Every per-page AI call failed; using fallback questions:", error);
    }
  } else {
    try {
      const unifiedPrompt = buildUnifiedAssignmentPrompt(
        blocks,
        instructorPrompt,
        context.text,
        language,
        langLabel,
        assessment[0].title
      );
      const raw = await generateContent(unifiedPrompt, {
        maxOutputTokens: 8192,
        temperature: 0.7,
        ephemeralProvider: ephemeralProvider ?? undefined,
      });
      parsedQuestions = parseUnifiedAssignmentQuestionsFromAI(raw, blocks) as Array<Record<string, unknown>>;
    } catch (error) {
      console.warn("[AssignmentGeneration] Unified prompt execution encountered issue, trying fallback:", error);
      let questionOffset = 0;
      for (const block of blocks) {
        const blockContext = context.forQuestions(questionOffset, block.questionCount);
        questionOffset += block.questionCount;
        try {
          const prompt = buildBlockPrompt(block, instructorPrompt, blockContext, langLabel);
          const raw = await generateContent(prompt, {
            maxOutputTokens: 4096,
            temperature: 0.7,
            ephemeralProvider: ephemeralProvider ?? undefined,
          });
          const blockParsed = parseQuestionsFromAI(raw, block.questionType) as Array<Record<string, unknown>>;
          parsedQuestions.push(...blockParsed);
        } catch {
          // Fallbacks will be created below if insufficient
        }
      }
    }
  }

  // Ensure every block has its required question count
  let qPointer = 0;
  for (const block of blocks) {
    const targetCount = block.questionCount || 1;
    for (let c = 0; c < targetCount; c++) {
      let q = parsedQuestions[qPointer++];
      if (!q || typeof q !== "object") {
        q = createFallbackQuestion(block.questionType, c + 1);
      }

      const isMatching = block.questionType === "matching";
      const rawCorrectAnswer = q["correct_answer"] ?? q["correctAnswer"];
      const fromOptions = isMatching ? extractMatchingFromOptions(q["options"]) : null;
      const fromAnswer =
        isMatching && !fromOptions ? extractMatchingFromCorrectAnswer(rawCorrectAnswer) : null;
      const aligned = isMatching
        ? alignMatchingColumns(
            q["left_items"] ?? q["leftItems"] ?? q["columnA"] ?? q["left"] ?? fromOptions?.leftItems ?? fromAnswer?.leftItems,
            q["right_items"] ?? q["rightItems"] ?? q["columnB"] ?? q["right"] ?? fromOptions?.rightItems ?? fromAnswer?.rightItems,
            rawCorrectAnswer
          )
        : null;
      const leftItems = aligned?.leftItems ?? [];
      const rightItems = aligned?.rightItems ?? [];

      const rubricPoints =
        normalizeRubricPoints(q["rubricPoints"] ?? q["rubric_points"]) ?? null;

      rows.push({
        attemptId,
        questionOrder: orderIndex++,
        questionType: block.questionType,
        questionText: String(
          q["question_text"] ?? q["questionText"] ?? q["question"] ?? `Question ${orderIndex}`
        ),
        options:
          isMatching && leftItems.length > 0 && rightItems.length > 0
            ? [JSON.stringify({ leftItems, rightItems })]
            : Array.isArray(q["options"])
              ? (q["options"] as string[])
              : null,
        correctAnswer: String(
          aligned?.correctAnswer ??
            rawCorrectAnswer ??
            q["referenceAnswer"] ??
            q["reference_answer"] ??
            ""
        ),
        rubricPoints,
        positiveMarks: block.positiveMarks,
        negativeMarks: block.negativeMarks,
        durationPerQuestion: block.durationPerQuestion,
      });
    }
  }

  // Persist atomically and idempotently. Concurrent generation attempts for the
  // same attempt serialize on the attempt row; the loser sees existing
  // questions and exits without inserting duplicates.
  await db.transaction(async (trx) => {
    const [lockedAttempt] = await trx
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.id, attemptId))
      .limit(1)
      .for("update");

    if (!lockedAttempt) throw new NotFoundError("Attempt");

    const existing = await trx
      .select({ id: generatedQuestions.id })
      .from(generatedQuestions)
      .where(eq(generatedQuestions.attemptId, attemptId))
      .limit(1);

    if (!existing[0] && rows.length > 0) {
      await trx.insert(generatedQuestions).values(rows);
    }

    await trx
      .update(assessments)
      .set({ isExecuted: true, updatedAt: new Date() })
      .where(eq(assessments.id, assessmentId));
  });
}

export async function getAttemptQuestions(attemptId: number) {
  const questions = await db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.attemptId, attemptId))
    .orderBy(generatedQuestions.questionOrder);

  return questions.map(sanitizeQuestion);
}

export async function countAttemptQuestions(attemptId: number): Promise<number> {
  const questions = await db
    .select({ id: generatedQuestions.id })
    .from(generatedQuestions)
    .where(eq(generatedQuestions.attemptId, attemptId));
  return questions.length;
}
