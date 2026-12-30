import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, generatedQuestions, studentAnswers } from "../../db/schema.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { enforceStudentByokPolicy } from "../config/byok.service.js";
import {
  buildGradingItem,
  gradeOpenEndedAnswers,
  toGradedAnswer,
} from "./student-evaluation.service.js";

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
  studentId: number,
  tries: number
): Promise<EphemeralProviderConfig | undefined> {
  if (tries >= STUDENT_KEY_TRIES) return undefined;
  try {
    return await enforceStudentByokPolicy(undefined, studentId);
  } catch {
    // A key typed only at submit time is never stored, so none may be available
    // now. The student already submitted; grade with the platform provider.
    return undefined;
  }
}

/**
 * Grades answers left ungraded because the AI was unavailable at submission,
 * then recalculates the attempt score. Returns how many are still ungraded.
 */
export async function regradeAttempt(attemptId: number, tries = 0): Promise<number> {
  const [attempt] = await db
    .select({ studentId: assessmentAttempts.studentId })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  if (!attempt) return 0;

  const pending = await db
    .select({ question: generatedQuestions, answer: studentAnswers.studentAnswer })
    .from(studentAnswers)
    .innerJoin(generatedQuestions, eq(studentAnswers.questionId, generatedQuestions.id))
    .where(and(eq(studentAnswers.attemptId, attemptId), isNull(studentAnswers.isCorrect)));
  if (pending.length === 0) return 0;

  const items = pending.map(({ question, answer }) => buildGradingItem(question, answer ?? ""));
  const results = await gradeOpenEndedAnswers(items, {
    ephemeralProvider: await resolveGrader(attempt.studentId, tries),
  });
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
          err instanceof Error ? err.message : err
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
    console.error("[Regrade] Sweep failed:", err instanceof Error ? err.message : err);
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
