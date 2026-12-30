import test from "node:test";
import assert from "node:assert/strict";
import {
  parseQuestionOptions,
  mapQuestionsWithParsedOptions,
  normalizeQuestionOptionEntries,
} from "./parseQuestionOptions.js";

test("parseQuestionOptions", async (t) => {
  await t.test("returns null for falsy options", () => {
    assert.strictEqual(parseQuestionOptions(null), null);
    assert.strictEqual(parseQuestionOptions(undefined), null);
    assert.strictEqual(parseQuestionOptions(""), null);
  });

  await t.test("returns array when options is already an array", () => {
    const opts = ["Option A", "Option B", "Option C"];
    assert.deepStrictEqual(parseQuestionOptions(opts), opts);
  });

  await t.test("parses JSON string array correctly", () => {
    const raw = JSON.stringify(["Option A", "Option B"]);
    assert.deepStrictEqual(parseQuestionOptions(raw), ["Option A", "Option B"]);
  });

  await t.test("parses JSON string object correctly (e.g. matching pairs)", () => {
    const raw = JSON.stringify({ leftItems: ["A"], rightItems: ["1"] });
    assert.deepStrictEqual(parseQuestionOptions(raw), {
      leftItems: ["A"],
      rightItems: ["1"],
    });
  });

  await t.test("returns null if parsed JSON is a primitive", () => {
    assert.strictEqual(parseQuestionOptions("42"), null);
    assert.strictEqual(parseQuestionOptions('"text"'), null);
  });

  await t.test("returns null on malformed JSON string", () => {
    assert.strictEqual(parseQuestionOptions("{not valid json"), null);
  });
});

test("mapQuestionsWithParsedOptions", async (t) => {
  await t.test("maps question items and parses their options", () => {
    const questions = [
      { id: 1, text: "Q1", options: '["A", "B"]' },
      { id: 2, text: "Q2", options: ["C", "D"] },
      { id: 3, text: "Q3", options: null },
    ];

    const result = mapQuestionsWithParsedOptions(questions);
    assert.deepStrictEqual(result, [
      { id: 1, text: "Q1", options: ["A", "B"] },
      { id: 2, text: "Q2", options: ["C", "D"] },
      { id: 3, text: "Q3", options: null },
    ]);
  });
});

test("normalizeQuestionOptionEntries", async (t) => {
  await t.test("normalizes arrays and JSON string arrays to letter-keyed entries", () => {
    assert.deepStrictEqual(normalizeQuestionOptionEntries(["Yes", "No"]), [
      ["A", "Yes"],
      ["B", "No"],
    ]);
    assert.deepStrictEqual(normalizeQuestionOptionEntries('["One","Two"]'), [
      ["A", "One"],
      ["B", "Two"],
    ]);
  });

  await t.test("maps numeric object keys to letters and preserves non-numeric keys", () => {
    assert.deepStrictEqual(
      normalizeQuestionOptionEntries({ 0: "First", 1: "Second" }),
      [
        ["A", "First"],
        ["B", "Second"],
      ]
    );
    assert.deepStrictEqual(
      normalizeQuestionOptionEntries({ A: "Alpha", B: "Beta" }),
      [
        ["A", "Alpha"],
        ["B", "Beta"],
      ]
    );
  });

  await t.test("coerces values to string when requested and handles invalid inputs", () => {
    assert.deepStrictEqual(
      normalizeQuestionOptionEntries([null, 42], { coerceToString: true }),
      [
        ["A", ""],
        ["B", "42"],
      ]
    );
    assert.deepStrictEqual(normalizeQuestionOptionEntries("{bad"), []);
    assert.deepStrictEqual(normalizeQuestionOptionEntries(null), []);
  });
});
