import { splitFormulaRuns, toPlainText } from "@/utils/plainMath.js";

/** A run from `splitFormulaRuns`. A formula is laid out left to right by itself in every language. */
export function FormulaRun({ isFormula, children }) {
  return isFormula ? <bdi dir="ltr">{children}</bdi> : children;
}

/**
 * Question or answer text as a person should read it, with symbols in place of formula code.
 * Only for display: save and submit the original text. `asTyped` keeps the characters of an
 * answer that a student wrote.
 */
export default function FormulaText({ text, asTyped = false }) {
  const original = String(text ?? "");
  return splitFormulaRuns(asTyped ? original : toPlainText(original)).map((run, index) => (
    <FormulaRun key={index} isFormula={run.isFormula}>
      {run.text}
    </FormulaRun>
  ));
}
