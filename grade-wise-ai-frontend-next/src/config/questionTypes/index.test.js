import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAPER_TRANSLATIONS } from "../../utils/paperTranslations.js";
import { getReportLabels } from "../../utils/reportLabels.js";
import { EXAM_LANGUAGES } from "../../utils/translations.js";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_NAMES,
  describeSettings,
  findQuestionType,
  getDefaultSettings,
  getFixedSize,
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
  for (const { type, settingsName, seconds, marks, marking, isTyped, paper, settings, size } of cases) {
    const definition = findQuestionType(type);
    const { fields, min, max } = definition.size ?? {};
    assert.deepEqual(
      {
        settingsName: definition.settingsName,
        seconds: definition.defaults.seconds,
        marks: definition.defaults.marks,
        marking: definition.marking?.setting ?? null,
        isTyped: Boolean(definition.isTypedAnswer),
        isMarkedByAi: Boolean(definition.isMarkedByAi?.()),
        paper: definition.paper,
        settings: (definition.settings ?? []).map(({ name }) => name),
        size: fields ? { fields: Object.keys(fields), min, max } : null,
      },
      { settingsName, seconds, marks, marking, isTyped, isMarkedByAi: isTyped, paper, settings, size },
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
