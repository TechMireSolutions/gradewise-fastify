import { splitFormulaRuns, toPlainText } from "./plainMath.js";

const BLANK_PATTERN = /(?:\[_{2,}\]|_{2,}|\[blank\]|\{\{blank\}\})/gi;
/** Stands for a blank while formula code is converted, which would otherwise rewrite "{{blank}}". */
const BLANK_MARK = "\uE000";

/**
 * Splits question text into runs to show, `{ isFormula, parts }`. Even parts are text and odd
 * ones are the index of a blank, counted through the whole question.
 */
export function splitBlankRuns(text) {
  let blankCount = 0;
  const marked = String(text ?? "").replace(BLANK_PATTERN, BLANK_MARK);
  const runs = splitFormulaRuns(toPlainText(marked)).map((run) => ({
    isFormula: run.isFormula,
    parts: run.text.split(BLANK_MARK).flatMap((part, index) => (index === 0 ? [part] : [blankCount++, part])),
  }));
  return { runs, blankCount };
}

export function parseBlankValues(answer, blankCount) {
  if (blankCount <= 1) return [answer || ""];
  if (!answer) return Array(blankCount).fill("");
  try {
    const parsed = JSON.parse(answer);
    if (Array.isArray(parsed)) {
      return Array.from({ length: blankCount }, (_, i) => String(parsed[i] ?? ""));
    }
  } catch {
    // Fallback if stored as plain string
  }
  const arr = Array(blankCount).fill("");
  arr[0] = String(answer);
  return arr;
}
