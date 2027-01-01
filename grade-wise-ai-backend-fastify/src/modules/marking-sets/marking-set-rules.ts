/** Which marking a block may have, and which set it is said to come from. Free of database access. */
import { isDeepStrictEqual } from "node:util";
import type { BlockMarking, MarkingSet, QuestionBlock } from "../../db/schema.js";

interface Marked {
  questionType: string;
  positiveMarks: number | string;
  negativeMarks: number | string;
  marking?: BlockMarking | null;
}

/** Whether two are marked alike. The database gives JSON keys in an order of its own, which does not count. */
export const isMarkedAlike = (a: Marked, b: Marked): boolean =>
  a.questionType === b.questionType &&
  Number(a.positiveMarks) === Number(b.positiveMarks) &&
  Math.abs(Number(a.negativeMarks)) === Math.abs(Number(b.negativeMarks)) &&
  isDeepStrictEqual(a.marking ?? null, b.marking ?? null);

interface Situation {
  /** The sets this person may use here. */
  sets: MarkingSet[];
  /** Whether they must use the institute's. */
  isFixed: boolean;
  /** The blocks as they are saved now. */
  existing?: QuestionBlock[];
}

/**
 * Gives each block the set it comes from, or none. `refused` are the positions of blocks whose
 * marking is not one of the institute's although it must be. Blocks that were saved earlier and
 * are still marked the same way always stay as they are.
 */
export function chooseMarkingSets<T extends Marked & { id?: number; markingSetId?: number | null }>(
  blocks: T[],
  { sets, isFixed, existing = [] }: Situation
): { blocks: T[]; refused: number[] } {
  const refused: number[] = [];
  // An id counts once: a second block with it is a new one.
  const saved = new Map(existing.map((block) => [block.id, block]));
  const chosen = blocks.map((block, index) => {
    const before = block.id === undefined ? undefined : saved.get(block.id);
    if (before) saved.delete(before.id);
    const isUnchanged = before !== undefined && isMarkedAlike(before, block);
    const matching = sets.filter((set) => isMarkedAlike(set, block));
    const wanted = block.markingSetId;
    // An edited set no longer matches its blocks. They keep pointing to it, so that the form can offer the change.
    if (isUnchanged && wanted && wanted === before.markingSetId) return block;

    const ofInstitute = sets.filter((set) => set.instituteId !== null && set.questionType === block.questionType);
    if (isFixed && ofInstitute.length > 0) {
      const usable = matching.filter((set) => set.instituteId !== null);
      if (usable.length === 0 && !isUnchanged) refused.push(index);
      const set = usable.find(({ id }) => id === wanted) ?? usable[0];
      return { ...block, markingSetId: set?.id ?? null };
    }
    return { ...block, markingSetId: matching.find(({ id }) => id === wanted)?.id ?? null };
  });
  return { blocks: chosen, refused };
}
