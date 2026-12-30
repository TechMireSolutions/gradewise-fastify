export function roundScore(score: number | string | null | undefined, decimals = 2): number {
  if (score === null || score === undefined || score === "") return 0;
  const num = typeof score === "string" ? parseFloat(score) : score;
  if (isNaN(num)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

/** Score as a percentage of the marks available, or null when there are none. */
export function computeAttemptPercentage(
  score: number,
  totalPossibleMarks: number
): number | null {
  if (!Number.isFinite(totalPossibleMarks) || totalPossibleMarks <= 0) {
    return null;
  }
  const numericScore = Number.isFinite(score) ? score : 0;
  return Number(((numericScore / totalPossibleMarks) * 100).toFixed(2));
}
