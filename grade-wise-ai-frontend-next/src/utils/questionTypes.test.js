import test from "node:test";
import assert from "node:assert/strict";
import { getQuestionType, isQuestionAnswered } from "./questionTypes.js";

test("getQuestionType", () => {
  assert.equal(getQuestionType({ question_type: "Multiple-Choice" }), "multiple_choice");
  assert.equal(getQuestionType({ questionType: "fill-in-blank" }), "fill_in_the_blank");
  assert.equal(getQuestionType({ question_type: "essay" }), "short_answer");
  assert.equal(getQuestionType({ question_type: "long-answer" }), "short_answer");
  assert.equal(getQuestionType({}), "");
  assert.equal(getQuestionType(null), "");
});

test("isQuestionAnswered", () => {
  const isAnswered = (questionType, answer) => isQuestionAnswered({ questionType, answer });
  for (const empty of [undefined, null, "", "  "]) assert.equal(isAnswered("short_answer", empty), false);
  assert.equal(isAnswered("true_false", false), true);
  assert.equal(isAnswered("matching", "[]"), false);
  assert.equal(isAnswered("matching", "{}"), false);
  assert.equal(isAnswered("matching", '[["a","b"]]'), true);
  assert.equal(isAnswered("matching", "a - b"), true);
  assert.equal(isAnswered("short_answer", "[]"), true);
  assert.equal(isQuestionAnswered(null), false);
});
