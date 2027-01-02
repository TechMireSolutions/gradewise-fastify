import { getWindowState } from "./examWindow.js";
import { hasResults } from "./studentAssessments.js";

/**
 * Where a student stands with an exam. `status` is one of:
 * `running` (begun and not handed in), `done`, `upcoming` (opens later), `unready` (its teacher is still
 * writing it), `closed` (missed, or every attempt ran out of time) and `open`.
 */
export function getExamState(assessment, now = Date.now()) {
  const isDone = hasResults(assessment);
  const maxAttempts = assessment.maxAttempts ?? 1;
  const attemptsUsed = assessment.attemptsUsed ?? (isDone ? 1 : 0);
  const isRunning = Boolean(assessment.hasPendingAttempt) || assessment.status === "pending";
  const isLocked = assessment.isLocked ?? (!isRunning && attemptsUsed >= maxAttempts);
  const windowState = getWindowState(assessment, now);
  const isReady = assessment.isReady !== false;

  const getStatus = () => {
    if (isRunning) return "running";
    if (isDone) return "done";
    if (windowState === "upcoming") return "upcoming";
    if (isLocked || windowState === "closed") return "closed";
    return isReady ? "open" : "unready";
  };
  return {
    status: getStatus(),
    windowState,
    isLocked,
    maxAttempts,
    attemptsUsed,
    /** It can be started, or gone on with. Also true for another attempt at an exam that is done. */
    canOpen: isRunning || (isReady && !isLocked && windowState === "open"),
  };
}

/** What the button that opens the exam says. */
export function getExamAction({ status, maxAttempts, attemptsUsed }) {
  const attempt = `Attempt ${attemptsUsed + 1}/${maxAttempts}`;
  if (status === "running") return maxAttempts > 1 ? `Resume ${attempt}` : "Resume Assessment";
  return attemptsUsed > 0 ? `Start ${attempt}` : "Start Assessment";
}

const ORDER = { running: 0, open: 1, upcoming: 2, unready: 3 };
/** Exams without the time in question come last. */
const orLast = (time) => time ?? Infinity;

/** What to do first: what is running, then what closes soonest, then what opens soonest. */
function compareUrgency(a, b) {
  if (a.status !== b.status) return ORDER[a.status] - ORDER[b.status];
  const time = a.status === "upcoming" ? "opensOn" : "closesOn";
  const [first, second] = [orLast(a.exam[time]), orLast(b.exam[time])];
  return first === second ? 0 : first - second;
}

const finishedAt = ({ exam }) => new Date(exam.completedAt ?? exam.closesAt ?? 0).getTime();

/**
 * A student's exams as the dashboard shows them: `next` (one, or null), `toTake` (the others, most urgent first)
 * and `finished` (newest first). Each entry is the state from `getExamState` with the exam itself as `exam`.
 */
export function groupExams(assessments = [], now = Date.now()) {
  const entries = assessments.map((exam) => ({ ...getExamState(exam, now), exam }));
  const [next = null, ...toTake] = entries.filter(({ status }) => status in ORDER).sort(compareUrgency);
  const finished = entries.filter(({ status }) => !(status in ORDER)).sort((a, b) => finishedAt(b) - finishedAt(a));
  return { next, toTake, finished };
}

/** The dashboard's line under its title: how things stand, in one sentence. */
export function describeExams({ next, toTake }) {
  if (!next) return "You have no exams to take right now.";
  if (next.status === "running") return "You have an exam running. Its clock does not stop while you are away.";
  const all = [next, ...toTake];
  const open = all.filter(({ status }) => status === "open").length;
  const later = all.length - open;
  const parts = [
    open > 0 && (open === 1 ? "1 exam is open now" : `${open} exams are open now`),
    later > 0 && (open > 0 ? `${later} more will open later` : later === 1 ? "1 exam will open later" : `${later} exams will open later`),
  ].filter(Boolean);
  return `${parts.join(", and ")}.`;
}
