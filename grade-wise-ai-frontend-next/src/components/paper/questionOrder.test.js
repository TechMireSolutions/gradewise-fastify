import test from "node:test";
import assert from "node:assert/strict";
import { findNeighbour, insertQuestion, moveQuestion, withIds } from "./questionOrder.js";

const list = withIds([
  { questionType: "multiple_choice", questionText: "A" },
  { questionType: "short_answer", questionText: "B" },
  { questionType: "multiple_choice", questionText: "C" },
]);
const texts = (questions) => questions.map((question) => question.questionText).join("");

test("a question moves only within its own section", () => {
  assert.equal(texts(moveQuestion(list, 0, 1)), "CBA");
  assert.equal(texts(moveQuestion(list, 2, -1)), "CBA");
  assert.equal(moveQuestion(list, 1, 1), list);
  assert.equal(findNeighbour(list, 0, -1), -1);
});

test("ids are different and stay with their question", () => {
  assert.equal(new Set(list.map((question) => question.id)).size, 3);
  assert.deepEqual(withIds(list), list);
  assert.equal(moveQuestion(list, 0, 1)[2].id, list[0].id);
});

test("a deleted question goes back where it was", () => {
  const without = list.filter((_, index) => index !== 1);
  assert.deepEqual(insertQuestion(without, 1, list[1]), list);
});
