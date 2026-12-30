import test from "node:test";
import assert from "node:assert/strict";
import { splitBlankSegments, parseBlankValues } from "./blankSegments.js";

test("splitBlankSegments", async (t) => {
  await t.test("returns empty part and zero count for empty input", () => {
    assert.deepStrictEqual(splitBlankSegments(""), { parts: [""], blankCount: 0 });
    assert.deepStrictEqual(splitBlankSegments(null), { parts: [""], blankCount: 0 });
  });

  await t.test("splits supported blank markers cleanly", () => {
    const r1 = splitBlankSegments("Water is made of ___ and [blank].");
    assert.strictEqual(r1.blankCount, 2);
    assert.strictEqual(r1.parts[0], "Water is made of ");
    assert.strictEqual(r1.parts[1], "___");
    assert.strictEqual(r1.parts[3], "[blank]");

    const r2 = splitBlankSegments("Hello {{blank}} world [___]!");
    assert.strictEqual(r2.blankCount, 2);
    assert.strictEqual(r2.parts[1], "{{blank}}");
    assert.strictEqual(r2.parts[3], "[___]");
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
