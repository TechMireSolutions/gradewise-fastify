import test from "node:test";
import assert from "node:assert/strict";
import {
  deterministicShuffleIndices,
  buildBezierPath,
  parseSavedMatches,
} from "./matchingBoardUtils.js";

test("deterministicShuffleIndices", async (t) => {
  await t.test("returns deterministic permutation not equal to identity for n >= 2", () => {
    const items = ["Alpha", "Beta", "Gamma", "Delta"];
    const first = deterministicShuffleIndices(items);
    const second = deterministicShuffleIndices(items);
    assert.deepStrictEqual(first, second);
    assert.deepStrictEqual([...first].sort((a, b) => a - b), [0, 1, 2, 3]);
    assert.ok(first.some((val, idx) => val !== idx));
  });

  await t.test("handles 0 and 1 items cleanly", () => {
    assert.deepStrictEqual(deterministicShuffleIndices([]), []);
    assert.deepStrictEqual(deterministicShuffleIndices(["Only"]), [0]);
  });
});

test("buildBezierPath generates valid SVG cubic bezier string", () => {
  const path = buildBezierPath(10, 20, 110, 60);
  assert.ok(path.startsWith("M 10 20 C "));
  assert.ok(path.endsWith("110 60"));
});

test("parseSavedMatches maps valid pairs to indices and ignores invalid entries", () => {
  const left = ["Hydrogen", "Oxygen"];
  const right = ["H", "O"];
  const raw = JSON.stringify([
    ["Hydrogen", "H"],
    ["Unknown", "O"],
    "bad-entry",
  ]);
  assert.deepStrictEqual(parseSavedMatches(raw, left, right), { 0: 0 });
  assert.deepStrictEqual(parseSavedMatches("{bad-json", left, right), {});
});
