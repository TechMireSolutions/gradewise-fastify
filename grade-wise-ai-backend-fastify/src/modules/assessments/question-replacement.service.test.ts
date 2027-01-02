import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ load: vi.fn(), generate: vi.fn(), provider: vi.fn() }));
vi.mock("./assessments-common.js", () => ({
  loadAssessmentForWriting: mocks.load,
  loadQuestionBlocks: async () => [
    { id: 1, questionType: "multiple_choice", questionCount: 5, numOptions: 3 },
    { id: 2, questionType: "multiple_choice", questionCount: 5, numOptions: 5, instructions: "Use case studies" },
  ],
}));
vi.mock("./source-context.js", () => ({
  gatherAssessmentContext: async () => ({ assignments: [{ pageNumber: 1, text: "Cells are small.", isWebPage: true }], focus: [{}], failedLinks: [] }),
}));
vi.mock("../config/byok.service.js", () => ({ getInstructorEphemeralProvider: mocks.provider }));
vi.mock("../../ai/generate.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../ai/generate.js")>()),
  generateContent: mocks.generate,
}));

import { replaceQuestionService } from "./question-replacement.service.js";

const user = { id: 2, role: "instructor" };
const input = { questionType: "multiple_choice", language: "en", existing: ["What is a cell?"] } as const;
const answer = (...texts: string[]) =>
  JSON.stringify(texts.map((question_text) => ({ question_text, options: ["one", "two", "three"], correct_answer: "one" })));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.load.mockResolvedValue({ id: 1, instructorId: 9, title: "Cells", prompt: "Biology" });
  mocks.provider.mockResolvedValue(null);
});

describe("replaceQuestionService", () => {
  it("returns one new question of the asked type", async () => {
    mocks.generate.mockResolvedValue(answer("What is a cell", "What is a nucleus?"));
    const question = await replaceQuestionService(1, { ...input, existing: [...input.existing] }, user);
    expect(question).toMatchObject({ question_text: "What is a nucleus?", question_type: "multiple_choice" });
    const prompt = String(mocks.generate.mock.calls[0]?.[0]);
    expect(prompt).toContain("write exactly 1 question ");
    expect(prompt).toContain("- What is a cell?");
    expect(prompt).toContain("Cells are small.");
  });

  it.each([[2, true], [1, false], [99, false], [undefined, false]])("follows the block it came from (%s)", async (blockId, isGuided) => {
    mocks.generate.mockResolvedValue(answer("New?"));
    await replaceQuestionService(1, { ...input, blockId, existing: [] }, user);
    expect(String(mocks.generate.mock.calls[0]?.[0]).includes("Use case studies")).toBe(isGuided);
  });

  it("uses the key of the assessment's own instructor", async () => {
    const key = { provider: "gemini", apiKey: "test" };
    mocks.provider.mockResolvedValue(key);
    mocks.generate.mockResolvedValue(answer("New?"));
    await replaceQuestionService(1, { ...input, existing: [] }, user);
    expect(mocks.provider).toHaveBeenCalledWith(9);
    expect(mocks.generate.mock.calls[0]?.[1]).toMatchObject({ ephemeralProvider: key });
  });

  it.each(["not json", "[]", answer("What is a cell?")])("fails rather than repeat a question or make one up: %s", async (raw) => {
    mocks.generate.mockResolvedValue(raw);
    await expect(replaceQuestionService(1, { ...input, existing: [...input.existing] }, user)).rejects.toMatchObject({
      statusCode: 502,
    });
  });

  it("asks the AI nothing for someone else's assessment", async () => {
    mocks.load.mockRejectedValue(new ForbiddenError());
    await expect(replaceQuestionService(1, { ...input, existing: [] }, user)).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
});
