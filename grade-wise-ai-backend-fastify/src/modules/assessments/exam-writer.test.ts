import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Passage } from "../../db/schema.js";

const mocks = vi.hoisted(() => ({ generate: vi.fn<(prompt: string, options: { system: string }) => Promise<string>>() }));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.generate }));

import { planWholeExam, writePassagesAndQuestions } from "./exam-writer.js";
import { describeExamCalls } from "./question-writer.js";

const passage = (source: Passage["source"], extra: Partial<Passage> = {}): Passage => ({
  assessmentId: 1, position: 0, source, title: null, text: null, instructions: null, pageFrom: null, pageTo: null, length: 50, ...extra,
});
const block = (questionType: string, questionCount: number, at: number | null = null) => ({ questionType, questionCount, passage: at });
const story = Array(10).fill("The old boat crossed the river every morning.").join(" ");
const source = Array(10).fill("The bridge over the river was built by hand.").join(" ");
const context = { assignments: [{ pageNumber: 3, text: "Cells are small." }], passageTexts: [[], [], [source]] };
const exam = (language = "en") => ({
  assessment: { title: "Rivers", prompt: null },
  blocks: [block("short_answer", 1), block("short_answer", 1, 0), block("true_false", 1, 0), block("short_answer", 2, 1), block("short_answer", 1, 2)],
  passages: [passage("pasted", { title: "Ferry", text: "The ferry sank in 1920." }), passage("ai", { instructions: "A short story" }), passage("excerpt")],
  context,
  language,
});

const isPassageCall = (prompt: string) => prompt.includes("Now write the passage");
/** Answers every question of a prompt, whatever its type. */
const answer = (prompt: string) => {
  const ids = [...new Set(prompt.match(/\bQ\d+\b/g) ?? [])];
  return JSON.stringify({ questions: ids.map((id) => ({ id, question_text: `What does ${id} say about it?`, correct_answer: "true" })) });
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.generate.mockReset().mockImplementation(async (prompt) => (isPassageCall(prompt) ? JSON.stringify({ title: "The boat", text: story }) : answer(prompt)));
});

describe("writePassagesAndQuestions", () => {
  it("writes from each passage apart, and never sends a pasted one to be written", async () => {
    const written = await writePassagesAndQuestions(exam());
    expect(written.passages).toMatchObject([{ title: "Ferry", text: "The ferry sank in 1920." }, { title: "The boat", text: story }, { title: null }]);
    expect(source).toContain(written.passages[2]?.text);
    expect(written.questions.filter(Boolean)).toHaveLength(6);

    const calls = mocks.generate.mock.calls.map(([prompt, { system }]) => ({ prompt, system }));
    expect(calls.filter(({ prompt }) => isPassageCall(prompt))).toHaveLength(1);
    const about = calls.filter(({ prompt }) => prompt.includes("<passage>"));
    expect(about).toHaveLength(3);
    for (const { prompt, system } of about) {
      expect(prompt).not.toContain("Cells are small.");
      expect(system).toContain('may say "the passage"');
    }
    const plain = calls.find(({ prompt }) => prompt.includes("Cells are small."));
    expect(plain?.prompt).not.toContain("ferry");
    expect(plain?.system).toContain('never mention "the text"');
  });

  it("writes no questions about a passage that could not be written", async () => {
    mocks.generate.mockImplementation(async (prompt) => {
      if (isPassageCall(prompt)) throw new Error("down");
      return answer(prompt);
    });
    const written = await writePassagesAndQuestions(exam());
    expect(written.passages[1]).toBeNull();
    expect(written.questions.map(Boolean)).toEqual([true, true, true, false, false, true]);
    expect(written.error).toMatchObject({ message: "down" });
  });

  it("asks again for a passage in another language or far too short", async () => {
    const urdu = Array(40).fill("کشتی ہر صبح دریا پار کرتی تھی۔").join(" ");
    const replies = [story, urdu];
    mocks.generate.mockImplementation(async (prompt) =>
      isPassageCall(prompt) ? JSON.stringify({ title: "کشتی", text: replies.shift() }) : answer(prompt)
    );
    const { passages } = await writePassagesAndQuestions(exam("ur"));
    expect(passages[1]?.text).toBe(urdu);
  });

  it("joins the four languages of a passage", async () => {
    const own = (text: string) => ({ title: "T", text });
    mocks.generate.mockImplementation(async (prompt) =>
      isPassageCall(prompt) ? JSON.stringify({ translations: { ur: own("کشتی"), en: own("Boat"), ar: own("قارب"), fa: own("قایق") } }) : "{}"
    );
    const { passages } = await writePassagesAndQuestions(exam("all"));
    expect(passages[1]?.text).toBe("[اردو] کشتی\n[English] Boat\n[العربية] قارب\n[فارسی] قایق");
  });
});

it("shows the instructor every call, with the rules that it is sent with", () => {
  const calls = planWholeExam(exam());
  const shown = describeExamCalls(calls);
  expect(calls[0]?.label).toBe("passage 2");
  expect(shown).toContain("(The AI writes this passage first.)");
  expect(shown.match(/Rules sent with/g)).toHaveLength(3);
});
