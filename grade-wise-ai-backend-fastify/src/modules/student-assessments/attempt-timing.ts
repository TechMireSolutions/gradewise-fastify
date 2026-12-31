import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";

export const SUBMISSION_GRACE_SECONDS = 120;

export interface ExamWindow {
  opensAt: Date | null;
  closesAt: Date | null;
  /** Whether closing ends the exams still running, or lets them have their full time. */
  endsAtClose: boolean;
}

/**
 * The moment closing ends an attempt, or null when it does not. `closesAtStart` is what the
 * student was told at the start: moving the closing time later gives more time, moving it
 * earlier never takes away answers from someone already writing.
 */
export function resolveForcedEnd(
  closesAtStart: Date | null | undefined,
  { closesAt, endsAtClose }: Pick<ExamWindow, "closesAt" | "endsAtClose">
): Date | null {
  if (!closesAtStart || !closesAt || !endsAtClose) return null;
  return closesAt > closesAtStart ? closesAt : closesAtStart;
}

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
  graceSeconds: number = SUBMISSION_GRACE_SECONDS,
  forcedEnd: Date | null = null
): boolean {
  if (forcedEnd && now.getTime() > forcedEnd.getTime() + graceSeconds * 1000) return true;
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
  now: Date = new Date(),
  forcedEnd: Date | null = null
): number {
  const untilForcedEnd = forcedEnd ? Math.floor((forcedEnd.getTime() - now.getTime()) / 1000) : Infinity;
  const elapsedSeconds = (now.getTime() - new Date(startedAt).getTime()) / 1000;
  if (!Number.isFinite(elapsedSeconds)) return Math.max(0, Math.min(totalDurationSeconds, untilForcedEnd));
  return Math.max(
    0,
    Math.min(totalDurationSeconds, untilForcedEnd, Math.floor(totalDurationSeconds - elapsedSeconds))
  );
}
