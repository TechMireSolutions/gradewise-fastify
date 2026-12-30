import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";

export const SUBMISSION_GRACE_SECONDS = 120;

export function computeTotalDurationSeconds(
  questions: Array<{ durationPerQuestion?: number | null }>
): number {
  if (questions.length === 0) return 0;
  return questions.reduce((sum, q) => {
    const perQuestion = Number(q.durationPerQuestion);
    return sum + (Number.isFinite(perQuestion) && perQuestion > 0 ? perQuestion : QUESTION_BLOCK_DEFAULTS.durationPerQuestion);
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

/**
 * Seconds the student has left, measured from the same start time the server
 * uses to accept submissions. Resuming an exam must never restart the clock.
 */
export function computeRemainingSeconds(
  startedAt: Date | string,
  totalDurationSeconds: number,
  now: Date = new Date()
): number {
  const elapsedSeconds = (now.getTime() - new Date(startedAt).getTime()) / 1000;
  if (!Number.isFinite(elapsedSeconds)) return totalDurationSeconds;
  return Math.max(
    0,
    Math.min(totalDurationSeconds, Math.floor(totalDurationSeconds - elapsedSeconds))
  );
}
