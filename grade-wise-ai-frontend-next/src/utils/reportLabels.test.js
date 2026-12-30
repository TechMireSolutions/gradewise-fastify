import test from "node:test";
import assert from "node:assert/strict";
import { REPORT_LABELS, getReportLabels } from "./reportLabels.js";
import { EXAM_LANGUAGES } from "./translations.js";

test("every exam language has every report label", () => {
  const keys = Object.keys(REPORT_LABELS.en);
  for (const { value } of EXAM_LANGUAGES) {
    assert.deepEqual(Object.keys(REPORT_LABELS[value]), keys, value);
    assert.ok(Object.values(REPORT_LABELS[value]).every(Boolean), value);
  }
});

test("an unknown language gets English labels", () => {
  assert.equal(getReportLabels(undefined), REPORT_LABELS.en);
});
