/** When a student can take an exam. The server decides; this only shows it. */

/** Zero seconds means that the moment has passed, so it must not count as "just now". */
const toLocalMoment = (seconds, now) => (seconds == null ? null : seconds > 0 ? now + seconds * 1000 : 0);

/**
 * Adds the opening and closing moments by this device's own clock, which may be wrong:
 * the server sends how many seconds are left. Call it as soon as the list arrives.
 */
export const withLocalTimes = (assessments, now = Date.now()) =>
  assessments.map((assessment) => ({
    ...assessment,
    opensOn: toLocalMoment(assessment.opensInSeconds, now),
    closesOn: toLocalMoment(assessment.closesInSeconds, now),
  }));

/** `upcoming`, `open` or `closed`. Exams without times are always open. */
export function getWindowState({ opensOn, closesOn } = {}, now = Date.now()) {
  if (closesOn != null && now >= closesOn) return "closed";
  return opensOn != null && now < opensOn ? "upcoming" : "open";
}

/** Seconds a student would get who starts now, when closing leaves less than the full time. Otherwise null. */
export function getShortenedSeconds({ closesOn, endsAtClose, durationSeconds } = {}, now = Date.now()) {
  if (closesOn == null || !endsAtClose) return null;
  const left = Math.max(0, Math.floor((closesOn - now) / 1000));
  return left < durationSeconds ? left : null;
}

/** Exams with a time that can still be started, the next one first. */
export const getTimetable = (assessments, now = Date.now()) =>
  assessments
    .filter((exam) => (exam.opensAt || exam.closesAt) && !exam.isLocked && getWindowState(exam, now) !== "closed")
    .sort((a, b) => (a.opensOn ?? a.closesOn) - (b.opensOn ?? b.closesOn));
