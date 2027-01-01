import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, generatedQuestions, studentAnswers } from "../../db/schema.js";
import { resolveGradingKey, type GradingKey } from "../config/assessment-ai-key.js";
import { loadAttemptPassages } from "./attempt-passages.js";
import { buildGradingItem, toGradedAnswer } from "./ai-grading.js";
import { gradeWithAi } from "./student-evaluation.service.js";
import { errorMessage } from "../../utils/errors.js";

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
const MAX_BACKOFF_MS = 6 * 60 * 60 * 1000;
const ATTEMPTS_PER_SWEEP = 10;
/** After this many failures the platform grader is used instead of the student's key. */
const STUDENT_KEY_TRIES = 3;

/** Failure backoff per exam attempt; in memory, so a restart simply retries sooner. */
const failures = new Map<number, { tries: number; retryAt: number }>();
let sweepRunning = false;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Sets the attempt score to the sum of its answer scores (never below zero). */
export async function recalculateAttemptScore(trx: Transaction, attemptId: number): Promise<number> {
  const [total] = await trx
    .select({ score: sql<string>`greatest(0, coalesce(sum(${studentAnswers.score}), 0))` })
    .from(studentAnswers)
    .where(eq(studentAnswers.attemptId, attemptId));
  const score = String(total?.score ?? 0);
  await trx.update(assessmentAttempts).set({ score }).where(eq(assessmentAttempts.id, attemptId));
  return Number(score);
}

async function resolveGrader(
  attempt: { studentId: number; instructorId: number; instituteId: number | null },
  tries: number
): Promise<GradingKey> {
  // The platform's key never grades for an institute, however often its own one fails.
  if (attempt.instituteId) return resolveGradingKey(attempt, attempt.studentId);
  if (tries >= STUDENT_KEY_TRIES) return {};
  try {
    return await resolveGradingKey(attempt, attempt.studentId);
  } catch {
    // A key typed only at submit time is never stored, so none may be available
    // now. The student already submitted; grade with the platform provider.
    return {};
  }
}

/**
 * Grades answers left ungraded because the AI was unavailable at submission,
 * then recalculates the attempt score. Returns how many are still ungraded. A mark that a teacher
 * gives meanwhile has a verdict, so the update below leaves it alone.
 */
async function regradeAttempt(attemptId: number, tries = 0): Promise<number> {
  const [attempt] = await db
    .select({
      studentId: assessmentAttempts.studentId,
      instructorId: assessments.instructorId,
      instituteId: assessments.instituteId,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  if (!attempt) return 0;

  const pending = await db
    .select({ question: generatedQuestions, answer: studentAnswers.studentAnswer })
    .from(studentAnswers)
    .innerJoin(generatedQuestions, eq(studentAnswers.questionId, generatedQuestions.id))
    .where(and(eq(studentAnswers.attemptId, attemptId), isNull(studentAnswers.isCorrect)));
  if (pending.length === 0) return 0;

  const passages = await loadAttemptPassages(attemptId, pending.map(({ question }) => question));
  const items = pending.map(({ question, answer }) => buildGradingItem(question, answer ?? "", passages));
  const results = await gradeWithAi(items, await resolveGrader(attempt, tries));
  if (results.size === 0) return items.length;

  await db.transaction(async (trx) => {
    // Serializes concurrent sweeps so the recalculated total is never stale.
    await trx
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.id, attemptId))
      .for("update");

    for (const item of items) {
      const result = results.get(item.id);
      if (!result) continue;
      const grade = toGradedAnswer(result, item.maxPoints);
      await trx
        .update(studentAnswers)
        .set({
          isCorrect: grade.isCorrect,
          score: String(grade.score),
          rubricBreakdown: grade.rubricBreakdown,
          needsReview: grade.needsReview ?? false,
        })
        .where(
          and(
            eq(studentAnswers.attemptId, attemptId),
            eq(studentAnswers.questionId, item.id),
            isNull(studentAnswers.isCorrect)
          )
        );
    }

    await recalculateAttemptScore(trx, attemptId);
  });

  return items.length - results.size;
}

/** Regrades every due attempt that still has ungraded answers. Never throws. */
export async function sweepUngradedAnswers(now = Date.now()): Promise<void> {
  if (sweepRunning) return;
  sweepRunning = true;
  try {
    const rows = await db
      .selectDistinct({ attemptId: studentAnswers.attemptId })
      .from(studentAnswers)
      .where(isNull(studentAnswers.isCorrect));

    const due = rows
      .map((row) => row.attemptId)
      .filter((id) => (failures.get(id)?.retryAt ?? 0) <= now)
      .slice(0, ATTEMPTS_PER_SWEEP);

    for (const attemptId of due) {
      const tries = failures.get(attemptId)?.tries ?? 0;
      let remaining = 1;
      try {
        remaining = await regradeAttempt(attemptId, tries);
      } catch (err) {
        console.error(
          `[Regrade] Attempt ${attemptId} failed:`,
          errorMessage(err)
        );
      }
      if (remaining === 0) {
        failures.delete(attemptId);
      } else {
        const delay = Math.min(MAX_BACKOFF_MS, SWEEP_INTERVAL_MS * 2 ** tries);
        failures.set(attemptId, { tries: tries + 1, retryAt: now + delay });
      }
    }
  } catch (err) {
    console.error("[Regrade] Sweep failed:", errorMessage(err));
  } finally {
    sweepRunning = false;
  }
}

export function startRegradeSweep(): NodeJS.Timeout {
  void sweepUngradedAnswers();
  const timer = setInterval(() => void sweepUngradedAnswers(), SWEEP_INTERVAL_MS);
  timer.unref();
  return timer;
}
