/** Path of the results page, opened on one attempt when its id is known. */
export const getResultsPath = (attemptId) =>
  attemptId ? `/student/analytics?attempt=${attemptId}` : "/student/analytics";

/**
 * True once an attempt has been submitted. `status` alone is not enough: it
 * describes the current attempt, which may be a retake still in progress.
 */
export const hasResults = (assessment) => Boolean(assessment?.completedAt && assessment?.attemptId);

/** Dashboard totals for a list of enrolled assessments. */
export function countAssessments(assessments = []) {
  const completed = assessments.filter(hasResults).length;
  return { total: assessments.length, completed, pending: assessments.length - completed };
}
