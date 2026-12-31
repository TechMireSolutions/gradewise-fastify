import { describe, expect, it } from "vitest";
import { readAiQuestions } from "./ai-questions.js";

const question = (n: number, extra = {}) => ({ question_text: `Q${n} {a} "b" [c]`, options: ["a", "b"], ...extra });
const texts = (raw: string) => readAiQuestions(raw).map((q) => String(q["question_text"] ?? q["question"]).slice(0, 2));

describe("readAiQuestions", () => {
  it.each([
    ["an object", JSON.stringify({ questions: [question(1), question(2)] })],
    ["a list", JSON.stringify([question(1), question(2)])],
    ["code fences", `Here you go:\n\`\`\`json\n${JSON.stringify([question(1), question(2)])}\n\`\`\``],
  ])("reads %s", (_name, raw) => expect(texts(raw)).toEqual(["Q1", "Q2"]));

  it("keeps the complete questions of a reply that was cut off, wherever it was cut", () => {
    const list = [question(1), question(2), question(3)];
    for (const raw of [JSON.stringify({ questions: list }), JSON.stringify(list)]) {
      const thirdStart = raw.indexOf('{"question_text":"Q3');
      for (let end = thirdStart; end < raw.lastIndexOf("}", raw.length - 2); end++) {
        expect(texts(raw.slice(0, end))).toEqual(["Q1", "Q2"]);
      }
    }
  });

  it("does not take the translations of an unfinished question for questions", () => {
    const translations = { ur: { question_text: "ur" }, en: { question_text: "en" } };
    const raw = JSON.stringify({ questions: [question(1, { translations }), question(2, { translations })] });
    expect(texts(raw.slice(0, -8))).toEqual(["Q1"]);
  });

  it("skips only the malformed question", () => {
    const raw = `[${JSON.stringify(question(1))},{"question_text":"Q2 \\(x\\)"},${JSON.stringify(question(3))}]`;
    expect(texts(raw)).toEqual(["Q1", "Q3"]);
  });

  it.each(["", "Sorry, I cannot do that.", "[1, 2]", "{}", "{\"a\":"])("finds nothing in %j", (raw) => {
    expect(readAiQuestions(raw)).toEqual([]);
  });
});
