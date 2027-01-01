import assert from "node:assert/strict";
import test from "node:test";
import { getMarkForm } from "./markChange.js";
import { getReviewQuestions } from "./questionResult.js";

const open = (raw) => getMarkForm(getReviewQuestions([{ questionType: "short_answer", positiveMarks: "2", studentAnswer: "So", isCorrect: false, score: "0.50", ...raw }])[0]);

test("a question without criteria takes one mark, within its limits", () => {
  const form = open({});
  assert.deepEqual(form.fields.map(({ label, hint }) => [label, hint])[0], ["Mark", "From 0 to 2"]);
  assert.deepEqual(form.initialValues, { score: "0.5", reason: "" });
  const isValid = (score) => form.schema.safeParse({ score, reason: "" }).success;
  assert.deepEqual(["0", "1,25", " 2 "].map(isValid), [true, true, true]);
  assert.deepEqual(["", "2.01", "-1", "1.255", "x"].map(isValid), [false, false, false, false, false]);
  assert.deepEqual(form.toRequest({ score: "1,25", reason: "  " }), { score: 1.25 });
});

test("marks that were lost start from 0, and an ungraded answer starts empty", () => {
  assert.equal(open({ score: "-0.25" }).initialValues.score, "0");
  assert.equal(open({ isCorrect: null, score: null }).initialValues.score, "");
});

test("a question with criteria takes a mark for each", () => {
  const criteriaToMark = [{ key: "facts", criterion: "Correct facts", maxMarks: 1.2 }, { criterion: "Examples", maxMarks: 0.8 }];
  const rubricBreakdown = { awardedScore: 1.2, maxScore: 2, criteria: [{ key: "facts", criterion: "Correct facts", status: "met", marks: 1.2, maxMarks: 1.2 }, { criterion: "Examples", status: "missed", marks: 0, maxMarks: 0.8 }] };
  const form = open({ criteriaToMark, rubricBreakdown });
  assert.deepEqual(form.initialValues, { "criterion-0": "1.2", "criterion-1": "0", reason: "" });
  assert.equal(form.schema.safeParse({ "criterion-0": "1.2", "criterion-1": "0.9", reason: "" }).success, false);
  assert.deepEqual(form.toRequest({ "criterion-0": "1", "criterion-1": "0.5", reason: " Good " }), { criteria: [1, 0.5], reason: "Good" });
});
