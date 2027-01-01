import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readNumber } from "./readNumber.js";

const { numbers, notNumbers } = JSON.parse(
  readFileSync(
    new URL("../../../grade-wise-ai-backend-fastify/src/modules/assessments/numbers.cases.json", import.meta.url),
    "utf8"
  )
);

test("numbers are read as the server reads them", () => {
  for (const [text, number] of numbers) assert.equal(readNumber(text), number, text);
  for (const text of [...notNumbers, null, undefined]) assert.equal(readNumber(text), null, String(text));
});
