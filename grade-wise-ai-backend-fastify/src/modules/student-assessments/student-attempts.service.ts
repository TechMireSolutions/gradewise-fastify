import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  studentAnswers,
  enrollments,
} from "../../db/schema.js";
import { eq, and, sql } from "drizzle-orm";
import { AppError, NotFoundError, ForbiddenError } from "../../utils/errors.js";
import { enqueueAssessmentGeneration } from "../../queue/index.js";
import {
  generateQuestionsForAttempt,
  getAttemptQuestions,
  countAttemptQuestions,
  type sanitizeQuestion,
} from "./generation.js";
import { gradeAnswers } from "./student-evaluation.service.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import {
  enforceStudentByokPolicy,
  getInstructorEphemeralProvider,
} from "../config/byok.service.js";

const useAsyncJobs = () =>
  process.env["USE_ASYNC_JOBS"] === "true" && Boolean(process.env["REDIS_URL"]);

export const SUBMISSION_GRACE_SECONDS = 120;

export function computeTotalDurationSeconds(
  questions: Array<{ durationPerQuestion?: number | null }>
): number {
  if (questions.length === 0) return 0;
  return questions.reduce((sum, q) => {
    const perQuestion = Number(q.durationPerQuestion);
    return sum + (Number.isFinite(perQuestion) && perQuestion > 0 ? perQuestion : 60);
  }, 0);
}

/**
 * Resolves the effective exam start timestamp as the latest of attempt creation
 * and generated question creation so async BullMQ generation time does not eat
 * into the student's allotted exam duration.
 */
export function resolveEffectiveStartTime(
  attemptStartedAt: Date | string,
  questions: Array<{ createdAt?: Date | string | null }>
): Date {
  let latestMs = new Date(attemptStartedAt).getTime();
  for (const q of questions) {
    if (!q.createdAt) continue;
    const ms = new Date(q.createdAt).getTime();
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  return new Date(latestMs);
}

export function isAttemptExpired(
  startedAt: Date | string,
  totalDurationSeconds: number,
  now: Date = new Date(),
  graceSeconds: number = SUBMISSION_GRACE_SECONDS
): boolean {
  if (!Number.isFinite(totalDurationSeconds) || totalDurationSeconds <= 0) {
    return false;
  }
  const startedMs = new Date(startedAt).getTime();
  const nowMs = now.getTime();
  if (!Number.isFinite(startedMs) || !Number.isFinite(nowMs)) {
    return false;
  }
  return nowMs > startedMs + (totalDurationSeconds + graceSeconds) * 1000;
}

// ─── Start Assessment ────────────────────────────────────────────────────────

export async function startAssessmentService(
  studentId: number,
  assessmentId: number,
  language = "en"
) {
  // Serialize concurrent starts for the same enrollment: locking the
  // enrollment row guarantees only one pending attempt can be created.
  const attemptId = await db.transaction(async (trx) => {
    const [enrollment] = await trx
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.assessmentId, assessmentId),
          eq(enrollments.studentId, studentId)
        )
      )
      .limit(1)
      .for("update");

    if (!enrollment) {
      throw new ForbiddenError("You are not enrolled in this assessment.");
    }

    const [pending] = await trx
      .select()
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, studentId),
          eq(assessmentAttempts.status, "pending")
        )
      )
      .limit(1);

    if (pending) return pending.id;

    const [assessment] = await trx
      .select({ id: assessments.id, maxAttempts: assessments.maxAttempts })
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new NotFoundError("Assessment");

    const maxAttempts = assessment.maxAttempts ?? 1;
    const [usage] = await trx
      .select({ count: sql<number>`count(*)::int` })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, studentId),
          sql`(${assessmentAttempts.status} <> 'abandoned' OR EXISTS (SELECT 1 FROM generated_questions gq WHERE gq.attempt_id = ${assessmentAttempts.id}))`
        )
      );
    if ((usage?.count ?? 0) >= maxAttempts) {
      throw new ForbiddenError(
        `You have reached the maximum number of attempts (${maxAttempts}) for this assessment.`
      );
    }

    const [attempt] = await trx
      .insert(assessmentAttempts)
      .values({ assessmentId, studentId, language, status: "pending" })
      .returning({ id: assessmentAttempts.id });

    if (!attempt) throw new AppError("CREATE_FAILED", "Failed to start assessment", 500);
    return attempt.id;
  });

  const questionCount = await countAttemptQuestions(attemptId);
  if (questionCount > 0) {
    const questions = await getAttemptQuestions(attemptId);
    const durationSeconds = computeTotalDurationSeconds(questions);
    return {
      attemptId,
      questions,
      durationSeconds,
      duration: Math.max(1, Math.ceil(durationSeconds / 60)),
      status: "pending",
      language,
    };
  }

  // Enforce instructor BYOK policy before enqueueing/running generation so a
  // missing required key fails clearly instead of leaving a "generating" attempt.
  const [assessmentOwner] = await db
    .select({ instructorId: assessments.instructorId })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (assessmentOwner) {
    await getInstructorEphemeralProvider(assessmentOwner.instructorId);
  }

  if (useAsyncJobs()) {
    const queued = await enqueueAssessmentGeneration({
      attemptId,
      assessmentId,
      studentId,
      language,
    });

    if (queued) {
      return {
        attemptId,
        questions: [],
        status: "generating",
        language,
      };
    }
  }

  await generateQuestionsForAttempt({
    attemptId,
    assessmentId,
    language,
  });

  const questions = await getAttemptQuestions(attemptId);
  const durationSeconds = computeTotalDurationSeconds(questions);

  return {
    attemptId,
    questions,
    durationSeconds,
    duration: Math.max(1, Math.ceil(durationSeconds / 60)),
    status: "pending",
    language,
  };
}

// ─── Attempt Generation Status ───────────────────────────────────────────────

export async function getAssessmentGenerationStatusService(
  studentId: number,
  assessmentId: number,
  attemptId: number
) {
  const attempt = await db
    .select()
    .from(assessmentAttempts)
    .where(
      and(
        eq(assessmentAttempts.id, attemptId),
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.assessmentId, assessmentId)
      )
    )
    .limit(1);

  if (!attempt[0]) throw new NotFoundError("Attempt");

  if (attempt[0].status === "abandoned") {
    return {
      attemptId,
      status: "failed",
      questions: [] as ReturnType<typeof sanitizeQuestion>[],
    };
  }

  const questionCount = await countAttemptQuestions(attemptId);
  if (questionCount === 0) {
    return { attemptId, status: "generating", questions: [] as ReturnType<typeof sanitizeQuestion>[] };
  }

  const questions = await getAttemptQuestions(attemptId);
  const durationSeconds = computeTotalDurationSeconds(questions);

  return {
    attemptId,
    status: "ready",
    questions,
    durationSeconds,
    duration: Math.max(1, Math.ceil(durationSeconds / 60)),
  };
}

// ─── Submit Assessment ───────────────────────────────────────────────────────

export async function submitAssessmentService(
  studentId: number,
  assessmentId: number,
  attemptId: number,
  answers: Array<{ questionId: number; answer: string }>,
  byok?: EphemeralProviderConfig
) {
  const attemptWhere = and(
    eq(assessmentAttempts.id, attemptId),
    eq(assessmentAttempts.studentId, studentId),
    eq(assessmentAttempts.assessmentId, assessmentId)
  );

  // Pre-flight validation before any AI grading call.
  const [attempt] = await db
    .select()
    .from(assessmentAttempts)
    .where(attemptWhere)
    .limit(1);

  if (!attempt) throw new AppError("INVALID_ATTEMPT", "Assessment attempt not found", 404);
  if (attempt.status === "completed") {
    throw new AppError("ALREADY_SUBMITTED", "This attempt has already been submitted", 400);
  }
  if (attempt.status === "abandoned") {
    throw new AppError("ATTEMPT_NOT_ACTIVE", "This attempt is no longer active", 400);
  }

  const questions = await db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.attemptId, attemptId));

  if (questions.length === 0) {
    throw new AppError("NO_QUESTIONS", "No questions found for this attempt", 400);
  }

  const totalDurationSeconds = computeTotalDurationSeconds(questions);
  const effectiveStart = resolveEffectiveStartTime(attempt.startedAt, questions);
  if (isAttemptExpired(effectiveStart, totalDurationSeconds)) {
    await db
      .update(assessmentAttempts)
      .set({ status: "abandoned" })
      .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.status, "pending")));
    throw new AppError(
      "ATTEMPT_EXPIRED",
      "Submission rejected because the exam time limit has expired.",
      400
    );
  }

  // De-duplicate answers by question so a malformed payload cannot violate
  // the (attempt_id, question_id) unique constraint.
  const incomingAnswers = Array.isArray(answers) ? answers : [];
  const dedupedAnswers = new Map<number, string>();
  for (const entry of incomingAnswers) {
    if (!Number.isInteger(entry.questionId)) continue;
    dedupedAnswers.set(entry.questionId, entry.answer);
  }

  // Strict two-pass grading runs outside the transaction so the attempt row
  // is not locked while the AI provider is being called. Objective questions
  // are graded locally; only ungraded open-ended answers are sent in one
  // batched LLM call. Missing grades fall back to deterministic grading.
  const effectiveByok = await enforceStudentByokPolicy(byok, studentId);
  const grades = await gradeAnswers(questions, dedupedAnswers, {
    ephemeralProvider: effectiveByok,
  });

  return db.transaction(async (trx) => {
    // Row lock makes submission idempotent under concurrent requests.
    const [lockedAttempt] = await trx
      .select()
      .from(assessmentAttempts)
      .where(attemptWhere)
      .limit(1)
      .for("update");

    if (!lockedAttempt) throw new AppError("INVALID_ATTEMPT", "Assessment attempt not found", 404);
    if (lockedAttempt.status === "completed") {
      throw new AppError("ALREADY_SUBMITTED", "This attempt has already been submitted", 400);
    }
    if (lockedAttempt.status === "abandoned") {
      throw new AppError("ATTEMPT_NOT_ACTIVE", "This attempt is no longer active", 400);
    }

    const questionMap = new Map(questions.map((q) => [q.id, q]));
    let totalScore = 0;
    let correctCount = 0;
    const answerRows: Array<typeof studentAnswers.$inferInsert> = [];

    for (const [questionId, answer] of dedupedAnswers) {
      const question = questionMap.get(questionId);
      if (!question) continue;

      const grade = grades.get(questionId);
      if (!grade) continue;
      const { score, isCorrect, rubricBreakdown } = grade;
      if (isCorrect) correctCount++;
      totalScore += score;

      answerRows.push({
        attemptId,
        questionId,
        studentAnswer: answer,
        isCorrect,
        score: String(score),
        rubricBreakdown,
      });
    }

    if (answerRows.length > 0) {
      await trx.insert(studentAnswers).values(answerRows);
    }

    const finalScore = Math.max(0, totalScore);

    await trx
      .update(assessmentAttempts)
      .set({
        status: "completed",
        completedAt: new Date(),
        score: String(finalScore),
      })
      .where(eq(assessmentAttempts.id, attemptId));

    return {
      attemptId,
      score: finalScore,
      totalQuestions: questions.length,
      correctAnswers: correctCount,
      status: "completed",
    };
  });
}
