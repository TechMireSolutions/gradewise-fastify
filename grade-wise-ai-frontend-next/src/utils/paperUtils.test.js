import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeFileName } from "./paperUtils.js";

test("sanitizeFileName", async (t) => {
  await t.test("replaces whitespace with underscores", () => {
    assert.strictEqual(
      sanitizeFileName("Midterm Exam Paper 2026"),
      "Midterm_Exam_Paper_2026"
    );
  });

  await t.test("strips special characters, punctuation, and path separators", () => {
    assert.strictEqual(
      sanitizeFileName("Final/Exam: CS-101 (v1.0)#@!"),
      "FinalExam_CS-101_v10"
    );
  });

  await t.test("preserves alphanumeric characters, hyphens, and underscores", () => {
    assert.strictEqual(
      sanitizeFileName("grade-wise_exam_01"),
      "grade-wise_exam_01"
    );
  });

  await t.test("keeps titles written in other scripts", () => {
    assert.strictEqual(sanitizeFileName("امتحان طبیعیات"), "امتحان_طبیعیات");
  });
});
