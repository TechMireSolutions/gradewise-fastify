import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countWords } from "./countWords.js";

const cases = JSON.parse(
  readFileSync(new URL("../../../grade-wise-ai-backend-fastify/src/modules/assessments/word-count.cases.json", import.meta.url), "utf8")
);

test("words are counted as the backend does when it marks", () => {
  for (const { text, words } of cases) assert.equal(countWords(text), words, JSON.stringify(text));
  assert.equal(countWords(null), 0);
});
