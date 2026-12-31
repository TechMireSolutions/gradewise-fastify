import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QuestionBlock } from "../../db/schema.js";
import { ServiceUnavailableError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("../../ai/generate.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../ai/generate.js")>()),
  generateContent: mocks.generate,
}));

import { toQuestionContent } from "../student-assessments/question-content.js";
import { buildUnifiedAssignmentPrompt } from "./question-prompts.js";
import {
  buildExamParts,
  explainNothingToWriteFrom,
  hasSomethingToWriteFrom,
  matchByType,
  splitBlocks,
  writeQuestions,
} from "./question-writer.js";

const block = (questionType: string, questionCount: number, extra = {}) =>
  ({ id: 1, questionType, questionCount, durationPerQuestion: 60, positiveMarks: "1", negativeMarks: "0", ...extra }) as QuestionBlock;
const context = {
  text: "",
  extraText: "",
  assignments: [],
  failedLinks: [],
  coverage: { pagesAvailable: 0, pagesUsed: 0, questionsRequested: 0, onePagePerQuestion: false },
  forQuestions: () => "",
};
const assessment = { title: "Cells", prompt: "Biology" };
let written = 0;
const reply = (count: number, question_type = "short_answer") =>
  Array.from({ length: count }, () => ({ question_text: `Question number ${++written}?`, question_type, correct_answer: "A" }));
/** How many questions a prompt asks for. */
const asked = (prompt: string) =>
  Number(prompt.match(/Generate exactly (\d+)/)?.[1] ?? [...prompt.matchAll(/section \d+: (\d+)/gi)].reduce((sum, m) => sum + Number(m[1]), 0));

const write = (blocks: QuestionBlock[], language = "en") =>
  writeQuestions({ assessment, blocks, context, language, isUsable: (q, type) => toQuestionContent(q, type) !== null });
const promptOf = (call: number) => String(mocks.generate.mock.calls[call]?.[0]);

beforeEach(() => {
  written = 0;
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("exam parts", () => {
  const blocks = [block("multiple_choice", 30), block("short_answer", 30)];

  it("keeps a short exam in one prompt, with the wording it always had", () => {
    const short = [block("short_answer", 5)];
    const parts = buildExamParts(assessment, short, { text: "Text" }, "en");
    expect(parts.map((part) => part.prompt)).toEqual([
      buildUnifiedAssignmentPrompt(short, "Biology", "Text", "en", "English", "Cells"),
    ]);
  });

  it.each([["en", 24], ["ur", 10], ["all", 5]])("splits a long exam in %s", (language, size) => {
    const parts = buildExamParts(assessment, blocks, { text: "" }, language);
    expect(parts.reduce((sum, part) => sum + part.count, 0)).toBe(60);
    expect(Math.max(...parts.map((part) => part.count))).toBe(size);
    expect(parts.map((part) => part.start)).toEqual(parts.map((_, i) => i * size));
  });

  it("splits inside a block and keeps the block's settings", () => {
    const split = splitBlocks([block("multiple_choice", 3, { instructions: "x" }), block("matching", 4)], 5);
    expect(split.map((part) => part.map((b) => [b.questionType, b.questionCount]))).toEqual([
      [["multiple_choice", 3], ["matching", 2]],
      [["matching", 2]],
    ]);
    expect(split[0]?.[0]?.instructions).toBe("x");
  });
});

describe("matchByType", () => {
  it("does not let one skipped question shift the rest", () => {
    const a = { question_type: "multiple_choice" };
    const b = { question_type: "Short Answer" };
    expect(matchByType([a, b], ["multiple_choice", "multiple_choice", "short_answer"])).toEqual([a, null, b]);
  });
});

describe("writeQuestions", () => {
  it("writes 100 questions in several calls", async () => {
    mocks.generate.mockImplementation(async () => JSON.stringify({ questions: reply(24) }));
    const { questions } = await write([block("short_answer", 50), block("short_answer", 50)]);
    expect(questions.filter(Boolean)).toHaveLength(100);
    expect(mocks.generate).toHaveBeenCalledTimes(5);
  });

  it("keeps what a cut reply contains and asks only for the rest", async () => {
    const cut = JSON.stringify({ questions: reply(5) }).slice(0, -60);
    mocks.generate.mockResolvedValueOnce(cut).mockResolvedValueOnce(JSON.stringify(reply(1)));
    const { questions } = await write([block("short_answer", 5)]);
    expect(questions.filter(Boolean)).toHaveLength(5);
    expect(asked(promptOf(1))).toBe(1);
    expect(promptOf(1)).toContain("- Question number 4?");
  });

  it("replaces a repeated question, but keeps it rather than fail the exam", async () => {
    const same = { question_text: "Same?", correct_answer: "A" };
    mocks.generate.mockResolvedValueOnce(JSON.stringify([same, same])).mockResolvedValueOnce(JSON.stringify(reply(1)));
    expect((await write([block("short_answer", 2)])).questions[1]).toMatchObject({ question_text: "Question number 1?" });

    mocks.generate.mockResolvedValue(JSON.stringify([same, same]));
    expect((await write([block("short_answer", 2)])).questions).toEqual([same, same]);
  });

  it("reports what could not be written", async () => {
    mocks.generate.mockResolvedValue("not json");
    expect((await write([block("short_answer", 2)])).questions).toEqual([null, null]);
  });

  it("does not keep asking when every provider is down", async () => {
    mocks.generate.mockRejectedValue(new ServiceUnavailableError("down"));
    const { error } = await write([block("short_answer", 2)]);
    expect(error).toBeInstanceOf(ServiceUnavailableError);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("gives web page text to a PDF exam as well", async () => {
    mocks.generate.mockResolvedValue(
      JSON.stringify({ questions: [{ chunkId: "C1", question: "Q?", referenceAnswer: "A" }] })
    );
    await writeQuestions({
      assessment,
      blocks: [block("short_answer", 1)],
      context: { ...context, assignments: [{ pageNumber: 1, text: "Page text" }], extraText: "From the website" },
      language: "en",
      isUsable: () => true,
    });
    expect(promptOf(0)).toContain("Page text");
    expect(promptOf(0)).toContain("From the website");
  });
});

describe("hasSomethingToWriteFrom", () => {
  const bare = { prompt: " " };
  it("needs instructions, a block's instructions, pages or web text", () => {
    expect(hasSomethingToWriteFrom(bare, [block("matching", 1)], context)).toBe(false);
    expect(hasSomethingToWriteFrom(assessment, [], context)).toBe(true);
    expect(hasSomethingToWriteFrom(bare, [block("matching", 1), block("matching", 1, { instructions: "x" })], context)).toBe(true);
    expect(hasSomethingToWriteFrom(bare, [], { ...context, extraText: "x" })).toBe(true);
    expect(hasSomethingToWriteFrom(bare, [], { ...context, assignments: [{ pageNumber: 1, text: "x" }] })).toBe(true);
  });

  it("names the link and what is wrong with it", () => {
    const failedLinks = [{ url: "https://a.com/x", reason: "private", message: "This link is private.", isTemporary: false }];
    expect(explainNothingToWriteFrom({ failedLinks }).message).toContain("https://a.com/x: This link is private.");
  });
});
