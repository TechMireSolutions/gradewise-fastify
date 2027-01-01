/** How long an attempt took, such as "12m 5s". */
export function formatTimeTaken(startedAt, completedAt) {
  const elapsedMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  const seconds = startedAt && elapsedMs > 0 ? Math.floor(elapsedMs / 1000) : 0;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** Headline figures of one exam attempt, for the results page. */
export function getAttemptSummary(details = {}) {
  const correctCount = details.correctAnswersCount ?? details.correct_answers ?? 0;
  const questionCount = details.totalQuestionsCount ?? details.total_questions ?? details.results?.length ?? 0;
  const pendingCount = details.pendingGradingCount ?? 0;

  return {
    title: details.title || details.assessmentTitle || "Assessment",
    scorePercentage: Number.parseFloat(details.scorePercentage ?? details.score ?? 0) || 0,
    correctCount,
    /** 0 when the attempt's questions are not known yet. */
    questionCount,
    /** Answers the AI has not graded yet. They are neither correct nor incorrect. */
    pendingCount,
    incorrectCount: Math.max(0, questionCount - correctCount - pendingCount),
    timeTaken: formatTimeTaken(details.startedAt, details.completedAt),
  };
}
