import {
  alignMatchingColumns,
  cleanExtraItems,
  extractMatchingFromOptions,
} from "../../modules/assessments/matching-pairs.js";
import { shuffledOutOfOrder } from "../shuffle.js";
import type { LangLabels, PaperQuestion } from "./types.js";

/** The letter printed beside an option, in the paper's language. */
export function optionLetter(lbl: LangLabels, index: number): string {
  return lbl.options[index] ?? String.fromCharCode(65 + index);
}

export interface PrintedMatchingColumns {
  leftItems: string[];
  rightItems: string[];
  /** What the answer key shows, e.g. "Cat -> B. Meow | Dog -> A. Bark". */
  answer?: string;
}

/**
 * The columns of a matching question as printed. Stored columns are aligned row by row, so
 * the second one is shuffled here: printing it as stored would give the answers away.
 */
export function getPrintedMatchingColumns(
  q: PaperQuestion,
  lbl: LangLabels,
  random?: () => number
): PrintedMatchingColumns {
  const embedded = q.options?.length === 1 ? extractMatchingFromOptions(q.options) : null;
  const aligned = alignMatchingColumns(
    q.leftItems?.length ? q.leftItems : embedded?.leftItems,
    q.rightItems?.length ? q.rightItems : embedded?.rightItems,
    q.correctAnswer
  );
  const { leftItems } = aligned;
  const extraItems = cleanExtraItems(q.extraItems?.length ? q.extraItems : embedded?.extraItems, aligned.rightItems);
  const rightItems = shuffledOutOfOrder([...aligned.rightItems, ...extraItems], random);
  const storedAnswer = q.correctAnswer?.trim() || undefined;

  // An answer that could not be read as pairs is printed as written, not guessed from the rows.
  const hasPairs = leftItems.length > 0 && aligned.rightItems.length > 0;
  if (!hasPairs || (storedAnswer && !aligned.correctAnswer)) {
    return { leftItems, rightItems, answer: storedAnswer };
  }

  const answer = leftItems
    .map((left, row) => {
      const right = aligned.rightItems[row]!;
      return `${left} -> ${optionLetter(lbl, rightItems.indexOf(right))}. ${right}`;
    })
    .join(" | ");
  return { leftItems, rightItems, answer };
}
