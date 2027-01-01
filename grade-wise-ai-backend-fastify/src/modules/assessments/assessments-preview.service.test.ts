import { beforeEach, expect, it, vi } from "vitest";
import type { Assessment } from "../../db/schema.js";

const mocks = vi.hoisted(() => ({ generate: vi.fn(), provider: vi.fn() }));
vi.mock("../../db/index.js", () => ({ db: {} }));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.generate, mapLanguageCode: (code: string) => code }));
vi.mock("../config/byok.service.js", () => ({ getInstructorEphemeralProvider: mocks.provider }));
vi.mock("./assessments-common.js", () => ({
  loadAssessmentForWriting: vi.fn(),
  requireQuestionBlocks: async () => [{ id: 1, questionType: "short_answer", questionCount: 1 }],
}));
vi.mock("./source-context.js", () => ({
  gatherAssessmentContext: async () => ({ assignments: [], failedLinks: [], coverage: {} }),
}));
vi.mock("./passages.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./passages.service.js")>()),
  loadPassages: async () => [],
}));

import { generatePreviewQuestionsWithCoverage } from "./assessments-preview.service.js";

const assessment = (instructorId: number) =>
  ({ id: 5, instructorId, title: "Cells", prompt: "Cells", updatedAt: new Date(0) }) as Assessment;

beforeEach(() => {
  mocks.generate.mockReset().mockImplementation(async () => '{"questions":[{"id":"Q1","question_text":"What?","correct_answer":"A cell"}]}');
});

it("reuses a sample written with an instructor's own key, but only for that instructor and model", async () => {
  const own = (model: string) => mocks.provider.mockResolvedValue({ provider: "gemini", apiKey: "secret", model });
  own("one");
  await generatePreviewQuestionsWithCoverage(assessment(1), "en");
  await generatePreviewQuestionsWithCoverage(assessment(1), "en");
  expect(mocks.generate).toHaveBeenCalledTimes(1);

  await generatePreviewQuestionsWithCoverage(assessment(2), "en");
  own("two");
  await generatePreviewQuestionsWithCoverage(assessment(1), "en");
  mocks.provider.mockResolvedValue(null);
  await generatePreviewQuestionsWithCoverage(assessment(1), "en");
  expect(mocks.generate).toHaveBeenCalledTimes(4);
});
