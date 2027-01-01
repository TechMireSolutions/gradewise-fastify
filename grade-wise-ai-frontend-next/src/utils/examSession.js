/**
 * Exam timing and answer drafts. Drafts live in localStorage per attempt so a
 * refresh, crash, or re-login during an exam never loses the student's answers.
 */
const DRAFT_PREFIX = "gradewise_exam_draft_";
const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getStorage() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Seconds left on the exam; the server's remaining time always wins. */
export function resolveRemainingSeconds({ remainingSeconds, durationSeconds, duration }, questions) {
  if (typeof remainingSeconds === "number" && Number.isFinite(remainingSeconds)) {
    return Math.max(0, remainingSeconds);
  }
  if (Number(durationSeconds) > 0) return Number(durationSeconds);
  const summed = questions.reduce((sum, q) => {
    const perQuestion = Number(q.durationPerQuestion ?? q.duration_per_question);
    return sum + (perQuestion > 0 ? perQuestion : 60);
  }, 0);
  return summed > 0 ? summed : (duration || 15) * 60;
}

/** `m:ss`, or `h:mm:ss` from one hour up. */
export function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const pad = (value) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
}

/** Seconds left at which students are told the time. Each needs a matching exam translation. */
export const EXAM_TIME_MARKS = [300, 60, 10];
/** The marks every student sees as a message. The others are only read out by screen readers. */
export const VISIBLE_TIME_MARKS = [300, 60];

/**
 * The mark passed between two timer readings, or null. A sleeping tab can skip
 * several at once; the lowest one is then the only one still true.
 */
export function crossedTimeMark(previous, current, marks) {
  if (current <= 0) return null;
  const crossed = marks.filter((mark) => previous > mark && current <= mark);
  return crossed.length > 0 ? Math.min(...crossed) : null;
}

/** Counts down to a fixed deadline, so sleeping or throttled tabs stay accurate. */
export function secondsUntil(deadlineAt, now = Date.now()) {
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

/** Wait before each automatic submission; the server accepts late ones for 30 seconds or more (`graceSeconds`). */
export function autoSubmitDelayMs(failedTries) {
  return Math.min(10_000, failedTries * 2_000);
}

/** True when the server never gave a verdict, so sending again can still work. */
export function canRetrySubmit(error) {
  const status = error?.status;
  return !status || status === 408 || status === 429 || status >= 500;
}

export function saveExamDraft(attemptId, questions, storage = getStorage(), now = Date.now()) {
  if (!storage || !attemptId) return;
  const answers = {};
  for (const q of questions) {
    if (q.answer !== null && q.answer !== undefined) answers[q.id] = q.answer;
  }
  try {
    storage.setItem(DRAFT_PREFIX + attemptId, JSON.stringify({ savedAt: now, answers }));
  } catch {
    // Storage full or blocked: the exam continues with in-memory answers.
  }
}

/** Returns the questions with any saved answers for this attempt filled in. */
export function restoreExamDraft(attemptId, questions, storage = getStorage()) {
  if (!storage || !attemptId) return questions;
  try {
    const answers = JSON.parse(storage.getItem(DRAFT_PREFIX + attemptId))?.answers;
    if (!answers || typeof answers !== "object") return questions;
    return questions.map((q) =>
      Object.hasOwn(answers, q.id) ? { ...q, answer: answers[q.id] } : q
    );
  } catch {
    return questions;
  }
}

export function clearExamDraft(attemptId, storage = getStorage()) {
  try {
    storage?.removeItem(DRAFT_PREFIX + attemptId);
  } catch {
    // Nothing to clean up when storage is blocked.
  }
}

/** Removes drafts from exams that were never submitted and are long over. */
export function pruneExamDrafts(storage = getStorage(), now = Date.now()) {
  if (!storage) return;
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
    for (const key of keys) {
      if (!key?.startsWith(DRAFT_PREFIX)) continue;
      let savedAt = 0;
      try {
        savedAt = Number(JSON.parse(storage.getItem(key))?.savedAt) || 0;
      } catch {
        // Unreadable drafts are removed.
      }
      if (now - savedAt > DRAFT_MAX_AGE_MS) storage.removeItem(key);
    }
  } catch {
    // Pruning is best effort.
  }
}
