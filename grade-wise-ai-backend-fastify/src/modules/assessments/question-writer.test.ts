import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QuestionBlock } from "../../db/schema.js";
import { ServiceUnavailableError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("../../ai/generate.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../ai/generate.js")>()),
  generateContent: mocks.generate,
}));

import {
  describeExamCalls,
  explainNothingToWriteFrom,
  hasSomethingToWriteFrom,
  planExamCalls,
  writeQuestions,
} from "./question-writer.js";

const block = (questionType: string, questionCount: number, extra = {}) =>
  ({ id: 1, questionType, questionCount, durationPerQuestion: 60, positiveMarks: "1", negativeMarks: "0", ...extra }) as QuestionBlock;
const context = {
  extraText: "",
  assignments: [],
  failedLinks: [],
};
const assessment = { title: "Cells", prompt: "Biology" };
let written = 0;
const reply = (count: number, question_type = "short_answer") =>
  Array.from({ length: count }, () => ({ question_text: `Question number ${++written}?`, question_type, correct_answer: "A" }));
/** How many questions a prompt asks for. */
const asked = (prompt: string) => Number(prompt.match(/write exactly (\d+)/)?.[1]);

const write = (blocks: QuestionBlock[], language = "en") =>
  writeQuestions({ assessment, blocks, context, language });
const promptOf = (call: number) => String(mocks.generate.mock.calls[call]?.[0]);

beforeEach(() => {
  written = 0;
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("writeQuestions", () => {
  it("writes 100 questions in several calls", async () => {
    mocks.generate.mockImplementation(async () => JSON.stringify({ questions: reply(20) }));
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

  it("asks once more for a question that is not as asked, then uses it after all", async () => {
    const short = { id: "Q1", question_text: "Which?", options: ["a", "b"], correct_answer: "a" };
    mocks.generate.mockResolvedValue(JSON.stringify([short]));
    const { questions } = await write([block("multiple_choice", 1, { numOptions: 4 })]);
    expect(questions[0]).toMatchObject({ question_text: "Which?", correct_answer: "a" });
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });

  it("asks again for an English question in an Urdu exam", async () => {
    const urdu = { id: "Q1", question_text: "خلیہ کیا ہے؟", correct_answer: "زندگی کی اکائی" };
    mocks.generate
      .mockResolvedValueOnce(JSON.stringify([{ ...urdu, question_text: "What is a cell?" }]))
      .mockResolvedValueOnce(JSON.stringify([urdu]));
    expect((await write([block("short_answer", 1)], "ur")).questions[0]).toEqual(urdu);
  });

  it("never returns a question the paper has already", async () => {
    mocks.generate.mockResolvedValue(JSON.stringify([{ id: "Q1", question_text: "What is a cell?", correct_answer: "A" }]));
    const { questions } = await writeQuestions({
      assessment, blocks: [block("short_answer", 1)], context, language: "en", existing: ["What is a cell"],
    });
    expect(questions).toEqual([null]);
  });

  it("asks again with the page and number the question had", async () => {
    const pages = [1, 2, 3].map((pageNumber) => ({ pageNumber, text: `Text of page ${pageNumber}` }));
    const answer = (n: number) => ({ id: `Q${n}`, question_text: `About ${n}?`, correct_answer: "A" });
    mocks.generate
      .mockResolvedValueOnce(JSON.stringify([answer(3), answer(1)]))
      .mockResolvedValueOnce(JSON.stringify([answer(2)]));
    const { questions } = await writeQuestions({
      assessment, blocks: [block("short_answer", 3)], context: { ...context, assignments: pages }, language: "en",
    });
    expect(questions.map((question) => question?.["question_text"])).toEqual(["About 1?", "About 2?", "About 3?"]);
    expect(promptOf(1)).toContain("Text of page 2");
    expect(promptOf(1)).not.toContain("Text of page 1");
    expect(promptOf(1)).toContain("(Q2)");
  });

  it("gives web page text to a PDF exam as well", async () => {
    mocks.generate.mockResolvedValue(
      JSON.stringify({ questions: [{ id: "Q1", question: "Q?", referenceAnswer: "A" }] })
    );
    await writeQuestions({
      assessment,
      blocks: [block("short_answer", 1)],
      context: { ...context, assignments: [{ pageNumber: 1, text: "Page text" }], extraText: "From the website" },
      language: "en",
    });
    expect(promptOf(0)).toContain("Page text");
    expect(promptOf(0)).toContain("From the website");
  });
});

describe("describeExamCalls", () => {
  it("shows the rules once, and each call with its questions and pages", () => {
    const assignments = Array.from({ length: 12 }, (_, i) => ({ pageNumber: i + 1, text: "Text" }));
    const calls = planExamCalls({ assessment, blocks: [block("short_answer", 12)], context: { ...context, assignments }, language: "en" });
    const text = describeExamCalls(calls);
    expect(text.match(/WHICH RULE WINS/g)).toHaveLength(1);
    expect(text).toContain("AI call 1 of 2: Q1–Q10 from Page 1, Page 2");
    expect(text).toContain("AI call 2 of 2: Q11–Q12 from Page 11, Page 12");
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
