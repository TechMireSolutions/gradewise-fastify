import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  questionBlocks,
  type GeneratedQuestion,
} from "../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { NotFoundError, ServiceUnavailableError, errorMessage } from "../../utils/errors.js";
import { generateContent, mapLanguageCode } from "../../ai/generate.js";
import { gatherAssessmentContext } from "../assessments/source-context.js";
import { buildBlockPrompt, buildUnifiedAssignmentPrompt } from "../assessments/question-prompts.js";
import {
  parseQuestionsFromAI,
  parseUnifiedAssignmentQuestionsFromAI,
} from "../assessments/question-parsing.js";
import { countTotalQuestions } from "../assessments/source-pages.js";
import {
  extractMatchingFromCorrectAnswer,
  extractMatchingFromOptions,
} from "../assessments/matching-pairs.js";
import { loadQuestionBlocks } from "../assessments/assessments-common.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { buildPageQuestionBatches } from "../assessments/page-question-batches.js";
import { generateQuestionsPerBatch } from "../assessments/page-question-generation.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";
import {
  toQuestionContent,
  type QuestionContent,
} from "./question-content.js";

/**
 * Options as a student may see them before grading. Matching columns are stored
 * row-aligned with their answers, so Column B is sorted: its order then depends
 * only on the items themselves and reveals nothing about the pairs.
 */
export function studentSafeOptions(
  q: Pick<GeneratedQuestion, "questionType" | "options" | "correctAnswer">
): string[] | null {
  if (q.questionType !== "matching") return q.options;
  const columns =
    extractMatchingFromOptions(q.options) ?? extractMatchingFromCorrectAnswer(q.correctAnswer);
  if (!columns) return null;
  const { leftItems, rightItems } = columns;
  return [
    JSON.stringify({
      leftItems,
      rightItems: Array.isArray(rightItems)
        ? [...rightItems].sort((a, b) => (String(a) < String(b) ? -1 : 1))
        : [],
    }),
  ];
}

export function sanitizeQuestion(q: GeneratedQuestion) {
  return {
    id: q.id,
    questionOrder: q.questionOrder,
    questionType: q.questionType,
    questionText: q.questionText,
    options: studentSafeOptions(q),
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

  let blocks = await loadQuestionBlocks(assessmentId);

  if (blocks.length === 0) {
    const [defaultBlock] = await db
      .insert(questionBlocks)
      .values({
        assessmentId,
        questionType: "multiple_choice",
        questionCount: 10,
        durationPerQuestion: QUESTION_BLOCK_DEFAULTS.durationPerQuestion,
        numOptions: QUESTION_BLOCK_DEFAULTS.numOptions,
        positiveMarks: String(QUESTION_BLOCK_DEFAULTS.positiveMarks),
        negativeMarks: String(QUESTION_BLOCK_DEFAULTS.negativeMarks),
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

  // One slot per configured question. Slots are only filled with usable
  // questions; anything still empty at the end fails the whole generation.
  const slots = blocks.flatMap((block) =>
    Array.from({ length: block.questionCount || 1 }, () => ({
      block,
      content: null as QuestionContent | null,
    }))
  );

  try {
    let parsedQuestions: unknown[];
    if (context.assignments.length > 0) {
      // PDF sources: batched AI calls, one labeled chunk per question.
      const pagePrompts = buildPageQuestionBatches(
        blocks,
        context.assignments,
        instructorPrompt,
        language,
        langLabel
      );
      parsedQuestions = await generateQuestionsPerBatch(pagePrompts, {
        ephemeralProvider: ephemeralProvider ?? undefined,
      });
    } else {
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
      parsedQuestions = parseUnifiedAssignmentQuestionsFromAI(raw, blocks);
    }
    slots.forEach((slot, index) => {
      slot.content = toQuestionContent(parsedQuestions[index], slot.block.questionType);
    });
  } catch (error) {
    console.warn(
      "[AssignmentGeneration] Primary generation failed; retrying per block:",
      errorMessage(error)
    );
  }

  // Second chance: one focused call per block for the questions still missing.
  for (const block of blocks) {
    const missing = slots.filter((slot) => slot.block === block && !slot.content);
    const firstMissing = missing[0];
    if (!firstMissing) continue;

    const written = slots.flatMap((slot) =>
      slot.block === block && slot.content ? [`- ${slot.content.questionText}`] : []
    );
    const blockInstructions =
      written.length > 0
        ? `${instructorPrompt}\n\nDo not repeat these existing questions:\n${written.join("\n")}`
        : instructorPrompt;

    try {
      const prompt = buildBlockPrompt(
        { ...block, questionCount: missing.length },
        blockInstructions,
        context.forQuestions(slots.indexOf(firstMissing), missing.length),
        langLabel
      );
      const raw = await generateContent(prompt, {
        maxOutputTokens: 4096,
        temperature: 0.7,
        ephemeralProvider: ephemeralProvider ?? undefined,
      });
      const replacements = parseQuestionsFromAI(raw, block.questionType).flatMap(
        (question) => toQuestionContent(question, block.questionType) ?? []
      );
      missing.forEach((slot, index) => {
        slot.content = replacements[index] ?? null;
      });
    } catch (error) {
      console.warn(
        `[AssignmentGeneration] Block ${block.id} retry failed:`,
        errorMessage(error)
      );
    }
  }

  // Set here rather than by the database default so exam deadlines do not
  // depend on the database session timezone.
  const createdAt = new Date();
  const rows = slots.flatMap(({ block, content }, questionOrder) =>
    content
      ? [{
          attemptId,
          questionOrder,
          questionType: block.questionType,
          ...content,
          positiveMarks: block.positiveMarks,
          negativeMarks: block.negativeMarks,
          durationPerQuestion: block.durationPerQuestion,
          createdAt,
        }]
      : []
  );

  // Never persist a partial or placeholder exam: throwing lets the queue retry,
  // and leaves the attempt without questions so it does not use up a try.
  if (rows.length < slots.length) {
    throw new ServiceUnavailableError(
      "We could not generate your questions right now. Please try again in a few minutes. This does not use up an attempt."
    );
  }

  // Persist atomically and idempotently. Concurrent generation attempts for the
  // same attempt serialize on the attempt row; the loser sees existing
  // questions and exits without inserting duplicates.
  await db.transaction(async (trx) => {
    const [lockedAttempt] = await trx
      .select({ id: assessmentAttempts.id, status: assessmentAttempts.status })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.id, attemptId))
      .limit(1)
      .for("update");

    if (!lockedAttempt) throw new NotFoundError("Attempt");
    // A closed attempt must stay question-free or it would count as used.
    if (lockedAttempt.status !== "pending") return;

    const existing = await trx
      .select({ id: generatedQuestions.id })
      .from(generatedQuestions)
      .where(eq(generatedQuestions.attemptId, attemptId))
      .limit(1);

    if (!existing[0]) {
      await trx.insert(generatedQuestions).values(rows);
      // Record the language actually used so a resumed exam matches it.
      await trx
        .update(assessmentAttempts)
        .set({ language })
        .where(eq(assessmentAttempts.id, attemptId));
    }

    // `updatedAt` stays: it marks edits, and a new value would discard cached previews.
    await trx
      .update(assessments)
      .set({ isExecuted: true })
      .where(eq(assessments.id, assessmentId));
  });
}

export async function loadAttemptQuestions(attemptId: number): Promise<GeneratedQuestion[]> {
  return db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.attemptId, attemptId))
    .orderBy(generatedQuestions.questionOrder);
}

/** Closes an attempt that is still open; a completed one is left alone. */
export async function abandonAttempt(attemptId: number): Promise<void> {
  await db
    .update(assessmentAttempts)
    .set({ status: "abandoned" })
    .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.status, "pending")));
}
