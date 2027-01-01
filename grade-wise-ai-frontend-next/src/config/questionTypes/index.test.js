import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAPER_TRANSLATIONS } from "../../utils/paperTranslations.js";
import { getReportLabels } from "../../utils/reportLabels.js";
import { EXAM_LANGUAGES } from "../../utils/translations.js";
import { QUESTION_TYPES, QUESTION_TYPE_NAMES, findQuestionType } from "./index.js";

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
  for (const { type, settingsName, seconds, marks, marking, isTyped, paper, size } of cases) {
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
        size: fields ? { fields: Object.keys(fields), min, max } : null,
      },
      { settingsName, seconds, marks, marking, isTyped, isMarkedByAi: isTyped, paper, size },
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
