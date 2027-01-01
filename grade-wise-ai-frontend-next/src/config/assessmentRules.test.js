import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_LIMITS, QUESTION_TYPES } from "./assessmentRules.js";

test("assessment rules match the backend limits", () => {
  assert.deepStrictEqual(ASSESSMENT_LIMITS, {
    MIN_TITLE: 3,
    MAX_TITLE: 200,
    MAX_PROMPT: 5000,
    MAX_BLOCK_INSTRUCTIONS: 1000,
    MAX_PAGE: 10_000,
    MIN_BLOCKS: 1,
    MAX_BLOCKS: 10,
    MIN_QUESTIONS: 1,
    MAX_QUESTIONS: 50,
    MIN_DURATION: 30,
    MAX_DURATION: 600,
    MIN_OPTIONS: 2,
    MAX_OPTIONS: 6,
    MIN_PAIRS: 2,
    MAX_PAIRS: 10,
    MIN_ATTEMPTS: 1,
    MAX_ATTEMPTS: 20,
    MAX_LINKS: 10,
    MIN_MARKS: 0.01,
    MAX_MARKS: 100,
    MAX_CRITERIA: 5,
    MAX_CRITERION_NAME: 60,
    MAX_CRITERION_DESCRIPTION: 200,
    MAX_SET_NAME: 60,
  });
  assert.deepStrictEqual(QUESTION_TYPES, [
    "multiple_choice",
    "short_answer",
    "true_false",
    "matching",
    "fill_in_the_blank",
  ]);
});
