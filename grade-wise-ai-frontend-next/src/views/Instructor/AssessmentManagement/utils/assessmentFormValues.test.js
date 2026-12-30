import test from "node:test";
import assert from "node:assert/strict";
import {
  changeBlockField,
  makeBlockEntry,
  settleBlockField,
  toBlockPayload,
} from "./assessmentFormValues.js";
import { QUESTION_TYPE_META } from "./assessmentBuilderUtils.js";

const meta = QUESTION_TYPE_META.multiple_choice;

test("negative marks are never above zero", () => {
  const settle = (value) =>
    settleBlockField({ questionType: "multiple_choice", negativeMarks: value }, "negativeMarks").negativeMarks;
  assert.equal(settle("0.5"), -0.5);
  assert.equal(settle(-1), -1);
  for (const blank of ["", "-", "-.", "-0.", "abc", null, undefined, 0]) {
    assert.ok(Object.is(settle(blank), 0), `expected 0 for ${blank}`);
  }
});

test("positive marks fall back to the type's default", () => {
  const settle = (value) =>
    settleBlockField({ questionType: "multiple_choice", positiveMarks: value }, "positiveMarks").positiveMarks;
  assert.equal(settle("2.5"), 2.5);
  assert.equal(settle("-3"), 3);
  for (const blank of ["", "-", "abc", null, undefined, 0]) {
    assert.equal(settle(blank), meta.defaultPositiveMarks);
  }
});

test("changing the type switches only an untouched duration", () => {
  const block = makeBlockEntry({ questionType: "multiple_choice" });
  assert.equal(
    changeBlockField(block, "questionType", "matching").durationPerQuestion,
    QUESTION_TYPE_META.matching.defaultDuration
  );
  const edited = { ...block, durationPerQuestion: 777 };
  assert.equal(changeBlockField(edited, "questionType", "matching").durationPerQuestion, 777);
});

test("matching blocks keep both sides equal", () => {
  const changed = changeBlockField({ questionType: "matching" }, "leftCount", "6");
  assert.equal(changed.rightCount, "6");
  const payload = toBlockPayload(changed);
  assert.equal(payload.leftCount, 6);
  assert.equal(payload.rightCount, 6);
});
