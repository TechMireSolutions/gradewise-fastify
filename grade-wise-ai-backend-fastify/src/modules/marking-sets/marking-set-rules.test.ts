import { describe, expect, it } from "vitest";
import type { MarkingSet, QuestionBlock } from "../../db/schema.js";
import { chooseMarkingSets, isMarkedAlike } from "./marking-set-rules.js";

const criteria = [{ name: "Examples", weight: 100, description: "Gives one real example" }];
const makeSet = (values: Partial<MarkingSet>): MarkingSet => ({
  id: 1, ownerId: null, instituteId: 3, name: "Set", questionType: "short_answer", positiveMarks: "2.00", negativeMarks: "0.00",
  marking: { criteria }, createdAt: new Date(), updatedAt: new Date(), ...values,
});
const ofInstitute = makeSet({});
const mine = makeSet({ id: 2, ownerId: 9, instituteId: null, positiveMarks: "5.00" });
const sets = [ofInstitute, mine];

const block = { questionType: "short_answer", positiveMarks: 2, negativeMarks: 0, marking: { criteria } };
const other = { ...block, positiveMarks: 4 };
const saved = (values: object) => ({ id: 7, markingSetId: null, ...other, ...values }) as unknown as QuestionBlock;

const choose = (one: Parameters<typeof chooseMarkingSets>[0][number], isFixed: boolean, existing?: QuestionBlock[]) => {
  const { blocks, refused } = chooseMarkingSets([one], { sets, isFixed, existing });
  return { setId: blocks[0]?.markingSetId, isRefused: refused.length > 0 };
};

describe("isMarkedAlike", () => {
  it("ignores the order of keys, the sign of a penalty and how numbers are written", () => {
    const reordered = [{ description: "Gives one real example", weight: 100, name: "Examples" }];
    expect(isMarkedAlike({ ...block, negativeMarks: -1 }, { ...block, positiveMarks: "2.00", negativeMarks: "1.00", marking: { criteria: reordered } })).toBe(true);
  });

  it.each([{ positiveMarks: 3 }, { negativeMarks: 1 }, { marking: null }, { questionType: "matching" }])("tells %j apart", (change) => {
    expect(isMarkedAlike(block, { ...block, ...change })).toBe(false);
  });
});

describe("teachers who may choose", () => {
  it("keeps a set that fits, and no set when it is unknown or the marking differs", () => {
    expect(choose({ ...block, markingSetId: 1 }, false)).toEqual({ setId: 1, isRefused: false });
    expect(choose({ ...block, positiveMarks: 5, markingSetId: 2 }, false)).toEqual({ setId: 2, isRefused: false });
    expect(choose({ ...block, markingSetId: 99 }, false).setId).toBeNull();
    expect(choose({ ...other, markingSetId: 1 }, false)).toEqual({ setId: null, isRefused: false });
  });

  it("keeps pointing to a set that was edited, until the block's marking changes", () => {
    const existing = [saved({ markingSetId: 1 })];
    expect(choose({ ...other, id: 7, markingSetId: 1 }, false, existing).setId).toBe(1);
    expect(choose({ ...other, id: 7, positiveMarks: 3, markingSetId: 1 }, false, existing).setId).toBeNull();
  });
});

describe("teachers who must use the institute's sets", () => {
  it("takes the institute's marking, and names its set", () => {
    expect(choose(block, true)).toEqual({ setId: 1, isRefused: false });
  });

  it("refuses other marking, also that of a set of their own", () => {
    expect(choose(other, true).isRefused).toBe(true);
    expect(choose({ ...block, positiveMarks: 5, markingSetId: 2 }, true).isRefused).toBe(true);
  });

  it("leaves types free for which the institute has no set", () => {
    expect(choose({ questionType: "matching", positiveMarks: 1, negativeMarks: 0 }, true).isRefused).toBe(false);
  });

  it("keeps an older block until its marking changes", () => {
    const existing = [saved({})];
    expect(choose({ ...other, id: 7 }, true, existing).isRefused).toBe(false);
    expect(choose({ ...other, id: 7, negativeMarks: 1 }, true, existing).isRefused).toBe(true);
    expect(choose({ ...other, id: 8 }, true, existing).isRefused).toBe(true);
  });

  it("counts a second block with the same id as new", () => {
    const older = { ...other, id: 7 };
    expect(chooseMarkingSets([older, older], { sets, isFixed: true, existing: [saved({})] }).refused).toEqual([1]);
  });
});
