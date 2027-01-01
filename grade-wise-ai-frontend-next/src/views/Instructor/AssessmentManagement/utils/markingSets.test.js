import test from "node:test";
import assert from "node:assert/strict";
import { changeBlockField, makeBlockEntry, toBlockPayload } from "./assessmentFormValues.js";
import { getMarkingChoice, toMarkingSet } from "./markingSets.js";

const criteria = [{ key: "facts", weight: 60 }, { name: "Examples", weight: 40, description: "Gives one real example" }];
const makeSet = (values) => ({
  id: 1, name: "Essay", questionType: "short_answer", positiveMarks: "2.00", negativeMarks: "0.00", marking: { criteria }, ...values,
});
const row = (values) => ({ id: 7, question_type: "short_answer", positive_marks: "4.00", negative_marks: "0.00", marking: null, ...values });

test("choosing a set fills in the block, and changing the marking leaves the set", () => {
  const block = changeBlockField(makeBlockEntry({ questionType: "short_answer" }), "markingSet", makeSet());
  assert.equal(block.positiveMarks, 2);
  assert.equal(block.marking.criteria[1].description, "Gives one real example");
  assert.equal(toBlockPayload(block).markingSetId, 1);
  assert.deepEqual(toBlockPayload(block).marking, { criteria });
  assert.equal(changeBlockField(block, "questionCount", 9).markingSetId, 1);
  for (const [field, value] of [["positiveMarks", 3], ["negativeMarks", "1"], ["marking", null], ["questionType", "matching"]]) {
    assert.equal(changeBlockField(block, field, value).markingSetId, null, field);
  }
});

test("a set made from a block marks the same way", () => {
  const block = changeBlockField(makeBlockEntry({ questionType: "short_answer" }), "markingSet", makeSet());
  const set = { ...makeSet(), ...toMarkingSet("Copy", block), id: 2 };
  assert.equal(getMarkingChoice({ ...block, markingSetId: 2 }, { mySets: [set] }).isOutdated, false);
});

test("a block tells when its set has changed since", () => {
  const block = changeBlockField(makeBlockEntry({ questionType: "short_answer" }), "markingSet", makeSet());
  const edited = makeSet({ positiveMarks: "3.00" });
  const choice = getMarkingChoice(block, { mySets: [edited] });
  assert.equal(choice.isOutdated, true);
  assert.equal(getMarkingChoice(changeBlockField(block, "markingSet", edited), { mySets: [edited] }).isOutdated, false);
  // A deleted set, or one of someone else, leaves the block with rules of its own.
  assert.equal(getMarkingChoice(block, { mySets: [] }).chosen, null);
});

test("where the institute decides, only its sets and unchanged older blocks are allowed", () => {
  const choices = { instituteSets: [makeSet()], mySets: [makeSet({ id: 2, positiveMarks: "5.00" })], isFixed: true };
  const older = makeBlockEntry(row());
  assert.equal(getMarkingChoice(older, choices).isAllowed, true);
  assert.equal(getMarkingChoice(older, choices).mySets.length, 0);
  assert.equal(getMarkingChoice({ ...older, id: "block-1" }, choices).isAllowed, false);
  assert.equal(getMarkingChoice(changeBlockField(older, "positiveMarks", 5), choices).isAllowed, false);
  assert.equal(getMarkingChoice(makeBlockEntry(row({ positive_marks: "2.00", marking: { criteria } })), choices).chosen.id, 1);
  // The institute has no set for matching, so teachers decide.
  assert.equal(getMarkingChoice(makeBlockEntry({ questionType: "matching" }), choices).mustUseSet, false);
  assert.equal(getMarkingChoice({ ...older, id: "block-1" }, { ...choices, isFixed: false }).isAllowed, true);
});

test("older blocks load and save unchanged", () => {
  const payload = toBlockPayload(makeBlockEntry(row()));
  assert.equal(payload.marking, null);
  assert.equal(payload.markingSetId, null);
  assert.equal(payload.id, 7);
});
