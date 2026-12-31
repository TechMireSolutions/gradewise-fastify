import test from "node:test";
import assert from "node:assert/strict";
import { MAX_SELECTED, addStudents, getPageState, removeStudents, toggleStudent } from "./studentSelection.js";

const make = (id, more) => ({ id, name: `Student ${id}`, email: `s${id}@example.test`, isEnrolled: false, ...more });
const pageOne = [make(1), make(2), make(3, { isEnrolled: true })];
const pageTwo = [make(4), make(5)];

test("ticks are kept from page to page", () => {
  const first = addStudents(new Map(), pageOne);
  const both = toggleStudent(first, pageTwo[0]);
  assert.deepEqual([...both.keys()], [1, 2, 4]);
  assert.deepEqual([...removeStudents(both, pageTwo).keys()], [1, 2]);
  assert.equal(first.size, 2, "the earlier selection is unchanged");
});

test("a student who is enrolled cannot be ticked and does not count for the page", () => {
  assert.equal(toggleStudent(new Map(), pageOne[2]).size, 0);
  assert.equal(getPageState(new Map(), pageOne), "none");
  assert.equal(getPageState(new Map([[1, pageOne[0]]]), pageOne), "some");
  assert.equal(getPageState(addStudents(new Map(), pageOne), pageOne), "all");
  assert.equal(getPageState(new Map(), [pageOne[2]]), "none");
});

test("no more are ticked than one request can enroll", () => {
  const many = Array.from({ length: MAX_SELECTED + 5 }, (_, id) => make(id + 1));
  assert.equal(addStudents(new Map(), many).size, MAX_SELECTED);
});
