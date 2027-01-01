import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAPER_TRANSLATIONS } from "../../utils/paperTranslations.js";
import { getReportLabels } from "../../utils/reportLabels.js";
import { EXAM_LANGUAGES } from "../../utils/translations.js";
import { describeMarking, summarizeMarking } from "../../utils/markingRules.js";
import { isQuestionAnswered } from "../../utils/questionTypes.js";
import { getMarginError, toPayloadMargin } from "./numerical.js";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_NAMES,
  describeSettings,
  findQuestionType,
  getDefaultSettings,
  getFixedSize,
  getMaxSeconds,
  toPayloadSettings,
} from "./index.js";

/** The backend tests its own definitions with the same file. */
const cases = JSON.parse(
  readFileSync(
    new URL(
      "../../../../grade-wise-ai-backend-fastify/src/modules/assessments/question-types/question-types.cases.json",
      import.meta.url
    ),
    "utf8"
  )
);

test("the question types agree with the backend", () => {
  assert.deepEqual([...QUESTION_TYPE_NAMES].sort(), cases.map(({ type }) => type).sort());
  for (const { type, settingsName, seconds, marks, maxSeconds = 600, marking, isTyped, paper, settings, size } of cases) {
    const definition = findQuestionType(type);
    const { fields, min, max } = definition.size ?? {};
    assert.deepEqual(
      {
        settingsName: definition.settingsName,
        seconds: definition.defaults.seconds,
        marks: definition.defaults.marks,
        maxSeconds: getMaxSeconds(type),
        marking: definition.marking?.setting ?? null,
        isTyped: Boolean(definition.isTypedAnswer),
        isMarkedByAi: Boolean(definition.isMarkedByAi?.()),
        paper: definition.paper,
        settings: (definition.settings ?? []).map(({ name }) => name),
        size: fields ? { fields: Object.keys(fields), min, max } : null,
      },
      { settingsName, seconds, marks, maxSeconds, marking, isTyped, isMarkedByAi: isTyped, paper, settings, size },
      type
    );
  }
});

test("every type has a name in every exam language, and a colour of its own", () => {
  for (const { value: language } of EXAM_LANGUAGES) {
    for (const type of QUESTION_TYPE_NAMES) {
      assert.ok(getReportLabels(language)[type], `${type} in the reports in ${language}`);
      assert.ok(PAPER_TRANSLATIONS[language][`type_${type}`], `${type} on papers in ${language}`);
    }
  }
  const colours = Object.values(QUESTION_TYPES).map(({ barClass }) => barClass);
  assert.equal(new Set(colours).size, colours.length);
});

test("a name that is not a type has no definition", () => {
  for (const name of ["essay", "", undefined, "toString"]) assert.equal(findQuestionType(name), undefined);
});

test("settings are sent only where they differ from a plain question", () => {
  const send = (questionType, settings) => toPayloadSettings({ questionType, settings });
  assert.deepEqual(send("matching", getDefaultSettings("matching")), { extraItems: 1 });
  assert.equal(send("matching", {}), null);
  assert.equal(send("multiple_choice", getDefaultSettings("multiple_choice")), null);
  assert.deepEqual(send("fill_in_the_blank", { blanks: 3, wordBank: true, extraItems: 2 }), { blanks: 3, wordBank: true });
  assert.equal(send("true_false", { blanks: 3 }), null);
  assert.deepEqual(describeSettings("fill_in_the_blank", { blanks: 3, wordBank: true }), ["3 blanks", "Word bank"]);
  assert.deepEqual(describeSettings("matching", null), []);
});

test("an assertion with a reason always has four choices", () => {
  const block = { questionType: "multiple_choice", numOptions: 6, settings: { style: "assertion_reason" } };
  assert.equal(getFixedSize(block).count, 4);
  assert.equal(QUESTION_TYPES.multiple_choice.countGuesses(block), 4);
  assert.equal(getFixedSize({ ...block, settings: null }), undefined);
});

test("several blanks that are all empty are no answer", () => {
  const { isAnswered, toReadable } = QUESTION_TYPES.fill_in_the_blank;
  assert.equal(isAnswered('["",""]'), false);
  assert.equal(isAnswered('["","x"]'), true);
  assert.equal(isAnswered("x"), true);
  assert.equal(toReadable('["leaf",""]'), "leaf, —");
});

test("an answer of several parts counts only once it has one", () => {
  const isAnswered = (questionType, answer) => isQuestionAnswered({ questionType, answer });
  for (const type of ["multiple_select", "ordering"]) {
    assert.equal(isAnswered(type, '["a"]'), true, type);
    for (const empty of ["", "[]", null]) assert.equal(isAnswered(type, empty), false, type);
  }
  assert.equal(isAnswered("categorizing", '{"a":"x"}'), true);
  for (const empty of ["", "{}", '{"a":""}']) assert.equal(isAnswered("categorizing", empty), false);
  assert.equal(isAnswered("numerical", "0"), true);
});

test("students are told how each new type is marked, in every exam language", () => {
  const PARTIAL = ["multiple_select", "ordering", "categorizing"];
  for (const { value: language } of EXAM_LANGUAGES) {
    for (const questionType of PARTIAL) {
      const getNotes = (partial, negativeMarks) => describeMarking({ questionType, negativeMarks, marking: { partial } }, language).notes;
      assert.equal(getNotes(true, 1).filter(Boolean).length, 2, `${questionType} in ${language}`);
      assert.equal(getNotes(true, 0).length, 1);
      assert.equal(getNotes(false, 1).filter(Boolean).length, 1);
      assert.notEqual(getNotes(false, 0)[0], getNotes(true, 0)[0]);
    }
    const [note] = describeMarking({ questionType: "numerical", marking: { margin: { kind: "percent", value: 2 } } }, language).notes;
    assert.ok(note.includes("±2%"), language);
    assert.ok(describeMarking({ questionType: "numerical" }, language).notes[0]);
  }
  assert.equal(summarizeMarking({ questionType: "numerical", marking: { margin: { kind: "amount", value: 0.5 } } }), "Numbers within ±0.5 are accepted");
});

test("a margin needs a number, unless the answer must be exact", () => {
  assert.equal(getMarginError({ kind: "exact" }), null);
  assert.equal(getMarginError(undefined), null);
  assert.equal(getMarginError({ kind: "percent", value: "2.5" }), null);
  for (const value of ["", "0", "-1", "51", "x", undefined]) assert.ok(getMarginError({ kind: "percent", value }), String(value));
  assert.deepEqual(toPayloadMargin({ kind: "amount", value: "0.5" }), { kind: "amount", value: 0.5 });
  assert.deepEqual(toPayloadMargin({ kind: "exact", value: 3 }), { kind: "exact" });
});

test("a word limit is always sent, and students are told it in every exam language", () => {
  const send = (settings) => toPayloadSettings({ questionType: "long_answer", settings });
  assert.deepEqual(send(getDefaultSettings("long_answer")), { wordLimit: 300 });
  assert.deepEqual([send({ wordLimit: "800" }), send({ wordLimit: "" }), send(null)], [{ wordLimit: 800 }, { wordLimit: 300 }, { wordLimit: 300 }]);
  assert.deepEqual(describeSettings("long_answer", { wordLimit: 800 }), ["Up to 800 words"]);
  assert.equal(getFixedSize({ questionType: "long_answer" }), undefined);

  const criteria = [{ key: "facts", weight: 100 }];
  for (const { value: language } of EXAM_LANGUAGES) {
    // A block, a question of an exam, and one of a preview.
    for (const rule of [{ settings: { wordLimit: 800 } }, { wordLimit: 800 }, { word_limit: 800 }]) {
      const { notes } = describeMarking({ questionType: "long_answer", marking: { criteria }, ...rule }, language);
      assert.equal(notes.length, 1);
      assert.ok(notes[0].includes("800"), language);
    }
    assert.equal(describeMarking({ questionType: "long_answer" }, language).notes.length, 2);
  }
});
