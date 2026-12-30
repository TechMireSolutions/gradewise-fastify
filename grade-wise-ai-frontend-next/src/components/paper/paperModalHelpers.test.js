import test from "node:test";
import assert from "node:assert/strict";
import { getCompleteRows, getEditableRows, normalizeLoadedQuestions } from "./paperModalHelpers.js";

test("normalizeLoadedQuestions takes marks from the question, then its own block", () => {
  const assessment = {
    question_blocks: [
      { question_type: "multiple_choice", positive_marks: 1 },
      { question_type: "short_answer", positive_marks: 3 },
    ],
  };
  const loaded = [
    { question_type: "short_answer", question_text: "From the backend", positive_marks: 2 },
    { question_type: "short_answer", question_text: "Without marks" },
    { question_type: "short_answer", question_text: "Edited", marks: 5, positive_marks: 2 },
  ];
  assert.deepEqual(
    normalizeLoadedQuestions(loaded, assessment).map((question) => question.marks),
    [2, 3, 5]
  );
});

test("getEditableRows offers three blank rows for an empty matching question", () => {
  assert.deepEqual(getEditableRows({}, "en"), {
    leftItems: ["", "", ""],
    rightItems: ["", "", ""],
  });
});

test("blank rows stay while editing and are left out of the paper", () => {
  const question = { leftItems: ["a", "", "c", ""], rightItems: ["1", "2", "3", ""] };
  assert.equal(getEditableRows(question, "en").leftItems.length, 4);
  assert.deepEqual(getCompleteRows(question, "en"), {
    leftItems: ["a", "c"],
    rightItems: ["1", "3"],
  });
});
