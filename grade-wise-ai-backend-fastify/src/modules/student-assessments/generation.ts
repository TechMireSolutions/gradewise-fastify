import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  questionBlocks,
  type Assessment,
  type GeneratedQuestion,
  type WrittenQuestion,
} from "../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { AppError, NotFoundError, ServiceUnavailableError, errorMessage } from "../../utils/errors.js";
import { gatherAssessmentContext } from "../assessments/source-context.js";
import {
  NOTHING_TO_WRITE_FROM,
  hasSomethingToWriteFrom,
  writeQuestions,
} from "../assessments/question-writer.js";
import {
  extractMatchingFromCorrectAnswer,
  extractMatchingFromOptions,
} from "../assessments/matching-pairs.js";
import { loadQuestionBlocks } from "../assessments/assessments-common.js";
import type { Transaction } from "../auth/user-accounts.js";
import { getExamFingerprint } from "./exam-fingerprint.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { isInstituteKeyProblem, resolveAssessmentAiKey } from "../config/assessment-ai-key.js";
import { INSTITUTE_KEY_PROBLEM } from "../institutes/institute-ai-key.service.js";
import { toQuestionContent } from "./question-content.js";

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
    marking: q.marking,
  };
}

const TRY_AGAIN_MESSAGE =
  "We could not generate your questions right now. Please try again in a few minutes. This does not use up an attempt.";
export const NOT_READY_MESSAGE =
  "This exam is not ready yet. Please tell your instructor. This does not use up an attempt.";

/** Failures that only the instructor or the institute can fix, so that trying again cannot help. */
export const isNotReadyCode = (code: string | null | undefined): boolean =>
  code === NOTHING_TO_WRITE_FROM || code === INSTITUTE_KEY_PROBLEM;

/** The key for writing a student's exam. The student is not told what is wrong with it. */
export async function resolveExamKey(
  assessment: Pick<Assessment, "instructorId" | "instituteId">
): Promise<EphemeralProviderConfig | undefined> {
  try {
    return await resolveAssessmentAiKey(assessment);
  } catch (err) {
    if (isInstituteKeyProblem(err)) throw new AppError(INSTITUTE_KEY_PROBLEM, NOT_READY_MESSAGE, 422);
    throw err;
  }
}

/** Writes the questions of one exam and saves nothing. `fingerprint` tells what they were written from. */
export async function writeExam(
  assessmentId: number,
  language: string
): Promise<{ questions: WrittenQuestion[]; fingerprint: string }> {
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

  const ephemeralProvider = await resolveExamKey(assessment[0]);
  const context = await gatherAssessmentContext(assessmentId, blocks, ephemeralProvider);
  if (!hasSomethingToWriteFrom(assessment[0], blocks, context)) {
    // The reasons are in the log and in the instructor's preview, never here.
    if (context.failedLinks.some((link) => link.isTemporary)) {
      throw new ServiceUnavailableError(TRY_AGAIN_MESSAGE);
    }
    throw new AppError(NOTHING_TO_WRITE_FROM, NOT_READY_MESSAGE, 422);
  }

  const { questions, error } = await writeQuestions({
    assessment: assessment[0],
    blocks,
    context,
    language,
    ephemeralProvider,
  });
  if (error) console.warn("[AssignmentGeneration] Some AI calls failed:", errorMessage(error));

  const slots = blocks.flatMap((block) => Array.from({ length: block.questionCount }, () => block));
  const rows = slots.flatMap((block, questionOrder) => {
    const content = toQuestionContent(questions[questionOrder], block.questionType);
    return content
      ? [{
          questionOrder,
          questionType: block.questionType,
          ...content,
          positiveMarks: block.positiveMarks,
          negativeMarks: block.negativeMarks,
          marking: block.marking,
          durationPerQuestion: block.durationPerQuestion,
        }]
      : [];
  });

  // Never persist a partial or placeholder exam: throwing lets the queue retry,
  // and leaves the attempt without questions so it does not use up a try.
  if (rows.length < slots.length) throw new ServiceUnavailableError(TRY_AGAIN_MESSAGE);
  return { questions: rows, fingerprint: getExamFingerprint(assessment[0], blocks) };
}

export async function generateQuestionsForAttempt(input: {
  attemptId: number;
  assessmentId: number;
  language: string;
}): Promise<void> {
  const { questions } = await writeExam(input.assessmentId, input.language);
  await db.transaction((trx) => saveExam(trx, input, questions));
}

/** Gives an open attempt its questions, unless it has some already. The exam's clock starts here. */
export async function saveExam(
  trx: Transaction,
  { attemptId, assessmentId, language }: { attemptId: number; assessmentId: number; language: string },
  questions: WrittenQuestion[]
): Promise<void> {
  // Idempotent. Concurrent generation attempts for the
  // same attempt serialize on the attempt row; the loser sees existing
  // questions and exits without inserting duplicates.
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
    // Set here rather than by the database default so exam deadlines do not
    // depend on the database session timezone.
    const createdAt = new Date();
    await trx.insert(generatedQuestions).values(questions.map((question) => ({ ...question, attemptId, createdAt })));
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
}

export async function loadAttemptQuestions(attemptId: number): Promise<GeneratedQuestion[]> {
  return db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.attemptId, attemptId))
    .orderBy(generatedQuestions.questionOrder);
}

/**
 * Closes an open attempt whose questions could not be written. Returns true, and leaves it open,
 * when another run has written them meanwhile: closing it then would use up a try.
 */
export async function closeUnlessWritten(attemptId: number, failureCode?: string): Promise<boolean> {
  return db.transaction(async (trx) => {
    // Whoever saves questions locks the same row, so they are either there by now or never will be.
    const [attempt] = await trx
      .select({ status: assessmentAttempts.status })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.id, attemptId))
      .for("update");
    if (attempt?.status !== "pending") return false;
    const [question] = await trx
      .select({ id: generatedQuestions.id })
      .from(generatedQuestions)
      .where(eq(generatedQuestions.attemptId, attemptId))
      .limit(1);
    if (question) return true;
    await trx
      .update(assessmentAttempts)
      .set({ status: "abandoned", failureCode })
      .where(eq(assessmentAttempts.id, attemptId));
    return false;
  });
}

/** Closes an attempt that is still open; a completed one is left alone. */
export async function abandonAttempt(attemptId: number): Promise<void> {
  await db
    .update(assessmentAttempts)
    .set({ status: "abandoned" })
    .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.status, "pending")));
}
