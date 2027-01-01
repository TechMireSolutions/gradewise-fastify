import test from "node:test";
import assert from "node:assert/strict";
import { describeMarking, getMarkingText, getPenalty, mergeMarkingRules, summarizeMarking } from "./markingRules.js";

const en = getMarkingText("en");
const notesOf = (questionType, marking, negativeMarks = "0.50") =>
  describeMarking({ questionType, marking, positiveMarks: "2.00", negativeMarks }).notes;

test("every exam language has every text", () => {
  for (const language of ["ur", "ar", "fa"]) {
    const text = getMarkingText(language);
    assert.deepEqual(Object.keys(text), Object.keys(en));
    for (const [key, value] of Object.entries(text)) assert.ok(value && value !== en[key], `${language}.${key}`);
  }
});

test("only answers that the app marks itself can lose marks", () => {
  const penalty = (questionType, marking) => getPenalty({ questionType, marking, negativeMarks: "-0.50" });
  assert.equal(penalty("multiple_choice"), 0.5);
  assert.equal(penalty("matching", { perPair: true }), 0.5);
  assert.equal(penalty("fill_in_the_blank", { acceptsSameMeaning: false }), 0.5);
  assert.equal(penalty("fill_in_the_blank", { acceptsSameMeaning: true }), 0);
  assert.equal(penalty("fill_in_the_blank", null), 0);
  assert.equal(penalty("short_answer", null), 0);
});

test("each type says what makes an answer right, also for blocks without a setting", () => {
  assert.deepEqual(notesOf("multiple_choice", null), []);
  assert.deepEqual(notesOf("matching", { perPair: true }), [en.perPair, en.perPairPenalty]);
  assert.deepEqual(notesOf("matching", { perPair: true }, "0"), [en.perPair]);
  assert.deepEqual(notesOf("matching", null), [en.allPairs]);
  assert.deepEqual(notesOf("fill_in_the_blank", null), [en.sameMeaning]);
  assert.deepEqual(notesOf("fill_in_the_blank", { acceptsSameMeaning: false }), [en.exactWord]);
  assert.deepEqual(notesOf("short_answer", null), [en.modelAnswer]);
});

test("built-in criteria are translated, and a teacher's own are not", () => {
  const marking = { criteria: [{ key: "facts", weight: 60 }, { name: "Use of examples", weight: 40, description: "Gives one" }] };
  assert.deepEqual(describeMarking({ questionType: "short_answer", marking }, "fa").criteria, [
    { name: "درستی اطلاعات", description: "", weight: 60 },
    { name: "Use of examples", description: "Gives one", weight: 40 },
  ]);
  assert.equal(summarizeMarking({ questionType: "short_answer", marking }), "Marked on Correct facts 60%, Use of examples 40%");
  assert.equal(summarizeMarking({ questionType: "matching", marking: null }), null);
});

test("blocks that are marked alike are shown once", () => {
  const block = { questionType: "true_false", questionCount: 3, positiveMarks: "1.00", negativeMarks: "0.00", marking: null };
  const merged = mergeMarkingRules([block, { ...block, questionCount: 2, positiveMarks: 1 }, { ...block, positiveMarks: "2.00" }]);
  assert.deepEqual(merged.map(({ questionCount }) => questionCount), [5, 3]);
  assert.deepEqual(mergeMarkingRules(undefined), []);
});

test("says what the settings of a block change", () => {
  const text = getMarkingText("en");
  const describe = (questionType, rule) => describeMarking({ questionType, negativeMarks: 0.5, ...rule });
  const exact = { marking: { acceptsSameMeaning: false } };
  assert.deepEqual(describe("fill_in_the_blank", { ...exact, settings: { blanks: 3 } }).notes, [text.exactWord, text.eachBlank, text.blankPenalty]);
  const withWords = describe("fill_in_the_blank", { marking: { acceptsSameMeaning: true }, settings: { wordBank: true } });
  assert.deepEqual([withWords.notes, withWords.penalty], [[text.wordBank], 0.5]);
  assert.deepEqual(describe("matching", { marking: { perPair: false }, settings: { extraItems: 2 } }).notes, [text.allPairs, text.extraItems]);
});

test("reads the same from a question, which has no settings", () => {
  const text = getMarkingText("en");
  const notesOf = (question) => describeMarking({ negativeMarks: 0, ...question }).notes;
  assert.deepEqual(notesOf({ questionType: "fill_in_the_blank", question_text: "A ____ and ____.", options: ["a", "b", "c", "d"] }), [text.wordBank, text.eachBlank]);
  assert.deepEqual(notesOf({ questionType: "fill_in_the_blank", questionText: "A ____.", options: null }), [text.sameMeaning]);
  const columns = (rightItems) => [JSON.stringify({ leftItems: ["a", "b"], rightItems })];
  const marking = { perPair: true };
  assert.deepEqual(notesOf({ questionType: "matching", marking, options: columns(["1", "2", "3"]) }), [text.perPair, text.extraItems]);
  assert.deepEqual(notesOf({ questionType: "matching", marking, options: columns(["1", "2"]) }), [text.perPair]);
});
