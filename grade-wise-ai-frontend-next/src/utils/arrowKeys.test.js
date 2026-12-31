import test from "node:test";
import assert from "node:assert/strict";
import { nextIndex } from "./arrowKeys.js";

test("arrow keys move and wrap around", () => {
  assert.equal(nextIndex("ArrowRight", 0, 3), 1);
  assert.equal(nextIndex("ArrowDown", 2, 3), 0);
  assert.equal(nextIndex("ArrowLeft", 0, 3), 2);
  assert.equal(nextIndex("ArrowUp", -1, 3), 2);
  assert.equal(nextIndex("Home", 2, 3), 0);
  assert.equal(nextIndex("End", 0, 3), 2);
});

test("left and right swap in a right-to-left layout", () => {
  assert.equal(nextIndex("ArrowLeft", 0, 3, true), 1);
  assert.equal(nextIndex("ArrowRight", 0, 3, true), 2);
  assert.equal(nextIndex("ArrowDown", 0, 3, true), 1);
});

test("other keys and empty lists are left alone", () => {
  assert.equal(nextIndex("Enter", 0, 3), null);
  assert.equal(nextIndex("ArrowDown", -1, 0), null);
});
