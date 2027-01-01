import test from "node:test";
import assert from "node:assert/strict";
import { PAPER_TRANSLATIONS } from "../../utils/paperTranslations.js";
import { buildBlankQuestions, normalizeLoadedQuestions, toPrintedQuestions, toSavedQuestions } from "./paperModalHelpers.js";
import { getEmptyPassages, getEndOfGroup, groupQuestions, normalizePassages, toPrintedPassages } from "./paperPassages.js";
import { getPaperFacts } from "./paperSettings.js";
import { findNeighbour } from "./questionOrder.js";

const questions = [
  { questionType: "short_answer", questionText: "Plain", marks: 2 },
  { questionType: "true_false", questionText: "A1", marks: 1, passage: 0 },
  { questionType: "short_answer", questionText: "A2", marks: 3, passage: 0 },
  { questionType: "short_answer", questionText: "C1", marks: 3, passage: 2 },
];
const passages = normalizePassages([{ title: "A", text: "First" }, { title: null, text: "Second" }, null]);

test("questions are grouped by passage and keep their place on the paper", () => {
  const groups = groupQuestions(questions, passages);
  assert.deepEqual(groups.map(({ place, items }) => [place, items.map(({ index }) => index)]), [[null, [0]], [0, [1, 2]], [1, []], [2, [3]]]);
  assert.deepEqual([getEndOfGroup(questions, null), getEndOfGroup(questions, 0), getEndOfGroup(questions, 2)], [1, 3, 4]);
});

test("a question about a passage changes places with any other about it, and with no one else", () => {
  assert.deepEqual([findNeighbour(questions, 1, 1), findNeighbour(questions, 2, -1), findNeighbour(questions, 2, 1), findNeighbour(questions, 0, 1)], [2, 1, -1, -1]);
});

test("a passage without text stops the paper only when it has questions", () => {
  assert.deepEqual(getEmptyPassages(questions, passages), [2]);
  assert.deepEqual(getEmptyPassages(questions.slice(0, 3), passages), []);
});

test("passages without questions are not printed, and the others keep their questions", () => {
  const printed = toPrintedPassages(toPrintedQuestions(questions), passages);
  assert.deepEqual(printed.passages, [{ title: "A", text: "First" }, { title: null, text: "" }]);
  assert.deepEqual(printed.questions.map(({ passage }) => passage), [undefined, 0, 0, 1]);
});

test("the passage of a question survives loading, saving and writing by hand", () => {
  const [loaded] = normalizeLoadedQuestions([{ question_type: "true_false", question_text: "Q", passage: 1 }], null);
  assert.equal(toSavedQuestions([loaded])[0].passage, 1);
  const blank = buildBlankQuestions({ question_blocks: [{ question_type: "matching", question_count: 1, passage: null }, { question_type: "true_false", question_count: 2, passage: 0 }] });
  assert.deepEqual(blank.map(({ passage }) => passage), [undefined, 0, 0]);
});

test("questions about a passage count in full, in a section of their own", () => {
  const facts = getPaperFacts(null, [questions[0], questions[0], ...questions.slice(1, 3)], "en", { short_answer: 1 });
  assert.deepEqual(facts.sections.map(({ type, count, marks }) => [type, count, marks]), [["short_answer", 2, 4], [null, 2, 4]]);
  assert.equal(facts.totalMarks, 6);
  assert.deepEqual(facts.attempts, { short_answer: 1 });
  assert.equal(facts.hasBubbles, true);
});

test("the editor's words about passages exist in every language", () => {
  for (const [language, words] of Object.entries(PAPER_TRANSLATIONS)) {
    for (const key of ["passage", "passageTitle", "passageText", "passageSectionHint", "needPassageText", "passageTooLong", "addPassageQuestion"]) {
      assert.ok(words[key], `${language}: ${key}`);
    }
  }
});
