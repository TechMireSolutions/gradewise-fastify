import test from "node:test";
import assert from "node:assert/strict";
import { getQuestionType } from "./questionTypes.js";

test("getQuestionType", () => {
  assert.equal(getQuestionType({ question_type: "Multiple-Choice" }), "multiple_choice");
  assert.equal(getQuestionType({ questionType: "fill-in-blank" }), "fill_in_the_blank");
  assert.equal(getQuestionType({ question_type: "essay" }), "short_answer");
  assert.equal(getQuestionType({ question_type: "long-answer" }), "short_answer");
  assert.equal(getQuestionType({}), "");
  assert.equal(getQuestionType(null), "");
});
