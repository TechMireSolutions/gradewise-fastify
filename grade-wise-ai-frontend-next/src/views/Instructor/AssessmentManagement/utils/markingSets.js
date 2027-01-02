import { toFormMarking, toPayloadMarking } from "./blockMarking.js";

/** How the blocks of the form and the saved marking sets go together. No React here. */

/** The marking as text, equal for two that mark alike. A block and a set both have these fields. */
export function getMarkingKey({ questionType, positiveMarks, negativeMarks, marking }) {
  const { perPair, acceptsSameMeaning, criteria, partial, margin } = toPayloadMarking(marking) ?? {};
  return JSON.stringify([
    questionType,
    Math.abs(Number(positiveMarks) || 0),
    Math.abs(Number(negativeMarks) || 0),
    perPair ?? null,
    acceptsSameMeaning ?? null,
    criteria?.map(({ key, name, description, weight }) => [key ?? name, description ?? "", weight]) ?? null,
    partial ?? null,
    margin ? [margin.kind, margin.value ?? null] : null,
  ]);
}

/** A set's marking on a saved set is as the API sends it, so it takes the way through the form. */
const getSetKey = (set) => getMarkingKey({ ...set, marking: toFormMarking(set.marking) });

/** The block after choosing `set`. It gets a copy, so that later changes to the set do not reach it. */
export const applyMarkingSet = (block, set) => ({
  ...block,
  positiveMarks: Number(set.positiveMarks),
  negativeMarks: -Math.abs(Number(set.negativeMarks)) || 0,
  marking: toFormMarking(set.marking),
  markingSetId: set.id,
});

/** What the API keeps of a block's marking under a name. */
export const toMarkingSet = (name, { questionType, positiveMarks, negativeMarks, marking }) => ({
  name,
  questionType,
  positiveMarks: Math.abs(Number(positiveMarks)),
  negativeMarks: Math.abs(Number(negativeMarks) || 0),
  marking: toPayloadMarking(marking),
});

/** Which sets a block can take and how it stands to them. The server decides the same when it saves. */
export function getMarkingChoice(block, { instituteSets = [], mySets = [], isFixed = false } = {}) {
  const ofType = (sets) => sets.filter(({ questionType }) => questionType === block.questionType);
  const ofInstitute = ofType(instituteSets);
  const mustUseSet = isFixed && ofInstitute.length > 0;
  const own = mustUseSet ? [] : ofType(mySets);
  const key = getMarkingKey(block);
  const fits = (set) => getSetKey(set) === key;
  const isOlder = typeof block.id === "number" && block.savedMarking === key;
  const named = [...ofInstitute, ...own].find(({ id }) => id === block.markingSetId) ?? null;
  const chosen = named ?? (mustUseSet ? ofInstitute.find(fits) : null) ?? null;
  return {
    instituteSets: ofInstitute,
    mySets: own,
    chosen,
    /** The set was edited after the block took its marking. */
    isOutdated: chosen !== null && !fits(chosen),
    mustUseSet,
    /** Saved earlier and not changed since, so it may stay as it is. */
    isOlder,
    isAllowed: !mustUseSet || isOlder || ofInstitute.some(fits),
  };
}

/** By input id, an error for each block that still needs one of the institute's sets. */
export const getMarkingSetErrors = (blocks, choices) =>
  Object.fromEntries(
    blocks.flatMap((block, index) =>
      getMarkingChoice(block, choices).isAllowed ? [] : [[`markingSet-${index}`, "Choose one of your institute's sets."]]
    )
  );
