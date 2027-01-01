import test from "node:test";
import assert from "node:assert/strict";
import { splitBlankRuns, parseBlankValues, setBlankValue } from "./blankSegments.js";

test("splitBlankRuns", async (t) => {
  await t.test("returns no runs and zero count for empty input", () => {
    assert.deepStrictEqual(splitBlankRuns(""), { runs: [], blankCount: 0 });
    assert.deepStrictEqual(splitBlankRuns(null), { runs: [], blankCount: 0 });
  });

  await t.test("splits every blank marker", () => {
    assert.deepStrictEqual(splitBlankRuns("Water is ___ and [blank], {{blank}} or [___]."), {
      runs: [{ isFormula: false, parts: ["Water is ", 0, " and ", 1, ", ", 2, " or ", 3, "."] }],
      blankCount: 4,
    });
  });

  await t.test("keeps blanks that stand inside formula code, in order", () => {
    assert.deepStrictEqual(splitBlankRuns(String.raw`$x^2 + {{blank}} = \frac{____}{2}$`), {
      runs: [{ isFormula: true, parts: ["x² + ", 0, " = (", 1, ")/2"] }],
      blankCount: 2,
    });
  });

  await t.test("keeps a formula and its blank together in a right-to-left sentence", () => {
    assert.deepStrictEqual(splitBlankRuns("اگر $x^2 = ____$ ہو تو ____ لکھیں"), {
      runs: [
        { isFormula: false, parts: ["اگر "] },
        { isFormula: true, parts: ["x² = ", 0, ""] },
        { isFormula: false, parts: [" ہو تو ", 1, " لکھیں"] },
      ],
      blankCount: 2,
    });
  });
});

test("parseBlankValues", async (t) => {
  await t.test("returns single-element array when blankCount <= 1", () => {
    assert.deepStrictEqual(parseBlankValues("Paris", 1), ["Paris"]);
    assert.deepStrictEqual(parseBlankValues("", 1), [""]);
  });

  await t.test("parses JSON array answers for multiple blanks", () => {
    assert.deepStrictEqual(parseBlankValues('["H2","O"]', 2), ["H2", "O"]);
    assert.deepStrictEqual(parseBlankValues('["only"]', 3), ["only", "", ""]);
  });

  await t.test("falls back to first slot on non-JSON string", () => {
    assert.deepStrictEqual(parseBlankValues("hydrogen", 2), ["hydrogen", ""]);
    assert.deepStrictEqual(parseBlankValues("", 2), ["", ""]);
  });
});

test("stores several blanks as a list, and nothing while all are empty", () => {
  assert.equal(setBlankValue([""], 0, "leaf"), "leaf");
  assert.equal(setBlankValue(["", ""], 1, "sugar"), '["","sugar"]');
  assert.equal(setBlankValue(["", "sugar"], 1, ""), "");
});
