/** Path of the results page, opened on one attempt when its id is known. */
export const getResultsPath = (attemptId) =>
  attemptId ? `/student/analytics?attempt=${attemptId}` : "/student/analytics";

/**
 * True once an attempt has been submitted. `status` alone is not enough: it
 * describes the current attempt, which may be a retake still in progress.
 */
export const hasResults = (assessment) => Boolean(assessment?.completedAt && assessment?.attemptId);

/** True once the student may see the result. Some exams release all results together, later. */
export const canSeeResults = (assessment) => hasResults(assessment) && !assessment.isResultHidden;

/** Dashboard totals for a list of enrolled assessments. */
export function countAssessments(assessments = []) {
  const completed = assessments.filter(hasResults).length;
  return { total: assessments.length, completed, pending: assessments.length - completed };
}

/** Whose exam it is, for the student: an institute's, or a private teacher's. The server understands `key` as `source`. */
export const getSource = ({ instituteId, instituteName, instructorId, instructorName }) =>
  instituteId
    ? { key: `institute-${instituteId}`, label: instituteName }
    : { key: `teacher-${instructorId}`, label: instructorName };

/** Every source in the list, each once, by name. */
export function listSources(assessments = []) {
  const sources = new Map(assessments.map(getSource).filter(({ label }) => label).map((source) => [source.key, source]));
  return [...sources.values()].sort((a, b) => a.label.localeCompare(b.label));
}
