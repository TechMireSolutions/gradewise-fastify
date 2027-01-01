import test from "node:test";
import assert from "node:assert/strict";
import { addCriterion, getCriteriaError, getDefaultMarking, getFairPenalty, shareEqually, toFormMarking, toPayloadMarking } from "./blockMarking.js";
import { changeBlockField, makeBlockEntry, toBlockPayload } from "./assessmentFormValues.js";

const saved = { criteria: [{ key: "facts", weight: 60 }, { name: "Use of examples", weight: 40 }] };
const errorFor = (criteria) => getCriteriaError({ criteria });
const one = (name, weight) => ({ name, weight });

test("saved criteria come back unchanged, and a renamed standard one becomes the teacher's own", () => {
  const form = toFormMarking(saved);
  assert.deepEqual(form.criteria.map(({ name }) => name), ["Correct facts", "Use of examples"]);
  assert.deepEqual(toPayloadMarking(form), saved);
  const renamed = { criteria: [{ ...form.criteria[0], name: " Accuracy " }, { ...form.criteria[1], weight: "40" }] };
  assert.deepEqual(toPayloadMarking(renamed).criteria, [{ name: "Accuracy", weight: 60 }, { name: "Use of examples", weight: 40 }]);
});

test("a saved block without rules keeps none, and presets start like new blocks", () => {
  const old = makeBlockEntry({ id: 4, question_type: "matching", marking: null });
  assert.equal(toBlockPayload(old).marking, null);
  assert.deepEqual(toBlockPayload(makeBlockEntry({ questionType: "matching" })).marking, { perPair: true });
  // A draft holds the form's own values.
  const draft = makeBlockEntry(JSON.parse(JSON.stringify(makeBlockEntry({ questionType: "short_answer", marking: saved }))));
  assert.deepEqual(toBlockPayload(draft).marking, saved);
});

test("changing the type brings the rules of the new type", () => {
  const block = makeBlockEntry({ questionType: "matching", marking: { perPair: false } });
  assert.deepEqual(changeBlockField(block, "questionType", "matching").marking, { perPair: false });
  assert.deepEqual(changeBlockField(block, "questionType", "fill_in_the_blank").marking, { acceptsSameMeaning: true });
  assert.equal(changeBlockField(block, "questionType", "true_false").marking, null);
});

test("criteria need names of their own and weights that make 100%", () => {
  assert.equal(getCriteriaError(null), null);
  assert.equal(getCriteriaError(getDefaultMarking("short_answer")), null);
  assert.equal(errorFor([one("A", "60"), one("B", 40)]), null);
  assert.match(errorFor([one("A", 60), one("B", 30)]), /They are 90% now/);
  assert.match(errorFor([one("A", 60), one(" a", 40)]), /same name/);
  assert.match(errorFor([one("A", 60), one(" ", 40)]), /Name each/);
  for (const weight of ["", 0, 99.5, -1]) assert.match(errorFor([one("A", weight), one("B", 100)]), /whole number/);
});

test("weights can be shared equally, and a new criterion gets what is missing", () => {
  assert.deepEqual(shareEqually([1, 2, 3].map(() => one("", 0))).map(({ weight }) => weight), [34, 33, 33]);
  assert.equal(addCriterion([one("A", 70)]).at(-1).weight, 30);
  assert.equal(addCriterion([one("A", 100)]).at(-1).weight, "");
});

test("the fair penalty cancels out guessing", () => {
  assert.equal(getFairPenalty({ questionType: "multiple_choice", numOptions: 4, positiveMarks: "1" }), 0.33);
  assert.equal(getFairPenalty({ questionType: "true_false", positiveMarks: 2 }), 2);
  assert.equal(getFairPenalty({ questionType: "matching", positiveMarks: 2 }), null);
  assert.equal(getFairPenalty({ questionType: "multiple_choice", numOptions: "", positiveMarks: 1 }), null);
});
