import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db/index.js", () => ({ db: { select: vi.fn() } }));

const generateContent = vi.fn<(prompt: string, options?: { maxOutputTokens?: number }) => Promise<string>>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (prompt: string, options?: { maxOutputTokens?: number }) =>
    generateContent(prompt, options),
}));

import { buildPageQuestionBatches } from "./page-question-batches.js";
import { generateQuestionsPerBatch } from "./page-question-generation.js";
import { assignPagesToQuestions, type SourcePage } from "./source-pages.js";

function makeBook(pageCount: number): SourcePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    text: `UNIQUE-PAGE-${i + 1}-TEXT`,
  }));
}

describe("generateQuestionsPerBatch", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("makes one AI call per batch, not per question, and maps results by chunkId", async () => {
    const pages = makeBook(4).map((page) => ({
      ...page,
      sectionBreadcrumb: "Ch. 1 – Intro",
    }));
    const { assignments } = assignPagesToQuestions(pages, 4);
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 4 }],
      assignments,
      "",
      "en",
      "English",
      { batchSize: 4, synthesis: false }
    );

    generateContent.mockImplementation(async (prompt) => {
      const chunks = [...prompt.matchAll(/=== CHUNK (C\d+) · Question \d+ · Page (\d+) ===/g)].map(
        (match) => ({ chunkId: match[1] as string, page: Number(match[2]) })
      );
      return JSON.stringify({
        questions: chunks.reverse().map(({ chunkId, page }) => ({
          chunkId,
          question: `Question for page ${page}`,
          questionType: "short_answer",
          referenceAnswer: `Answer for page ${page}`,
          rubricPoints: [`Mentions page ${page} idea (1 pt)`],
        })),
      });
    });

    const results = await generateQuestionsPerBatch(batches);

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(4);
    results.forEach((question, index) => {
      const pageNumber = assignments[index]?.pageNumber;
      expect(question?.["chunkId"]).toBe(`C${index + 1}`);
      expect(question?.["pageNumber"]).toBe(pageNumber);
      expect(question?.["question_text"]).toBe(`Question for page ${pageNumber}`);
      expect(question?.["correct_answer"]).toBe(`Answer for page ${pageNumber}`);
      expect(question?.["rubricPoints"]).toEqual([`Mentions page ${pageNumber} idea (1 pt)`]);
    });
  });

  it("retries a missing question index individually and fills the paper", async () => {
    const pages = makeBook(3);
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 3 }],
      pages,
      "",
      "en",
      "English",
      { batchSize: 3, synthesis: false }
    );

    let call = 0;
    generateContent.mockImplementation(async () => {
      call++;
      if (call === 1) {
        return JSON.stringify({
          questions: [
            { chunkId: "C1", question: "Q1", questionType: "short_answer", referenceAnswer: "A1", rubricPoints: ["P1"] },
            { chunkId: "C3", question: "Q3", questionType: "short_answer", referenceAnswer: "A3", rubricPoints: ["P3"] },
          ],
        });
      }
      return JSON.stringify({
        questions: [
          { chunkId: "C2", question: "Q2", questionType: "short_answer", referenceAnswer: "A2", rubricPoints: ["P2"] },
        ],
      });
    });

    const results = await generateQuestionsPerBatch(batches);

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(results.map((question) => question?.["question_text"])).toEqual(["Q1", "Q2", "Q3"]);
    expect(results[1]?.["rubricPoints"]).toEqual(["P2"]);
    expect(results[1]?.["chunkId"]).toBe("C2");
  });

  it("falls back to individual retries when a batch call fails", async () => {
    const pages = makeBook(2);
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 2 }],
      pages,
      "",
      "en",
      "English",
      { batchSize: 2, synthesis: false }
    );

    let call = 0;
    generateContent.mockImplementation(async (prompt) => {
      call++;
      if (call === 1) throw new Error("rate limited");
      const match = prompt.match(/=== CHUNK (C\d+) · Question \d+ · Page (\d+) ===/);
      const chunkId = match?.[1] ?? "C1";
      const page = match?.[2] ?? "1";
      return JSON.stringify({
        questions: [
          {
            chunkId,
            question: `Retry for page ${page}`,
            questionType: "short_answer",
            referenceAnswer: "A",
            rubricPoints: ["P"],
          },
        ],
      });
    });

    const results = await generateQuestionsPerBatch(batches);

    expect(generateContent).toHaveBeenCalledTimes(3); // failed batch + 2 retries
    expect(results).toHaveLength(2);
    expect(results.every((question) => question !== null)).toBe(true);
    expect(results[0]?.["question_text"]).toBe("Retry for page 1");
    expect(results[1]?.["question_text"]).toBe("Retry for page 2");
  });

  it("throws when every batch and retry call fails", async () => {
    generateContent.mockRejectedValue(new Error("no AI provider configured"));
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 2 }],
      makeBook(2),
      "",
      "en",
      "English"
    );
    await expect(generateQuestionsPerBatch(batches)).rejects.toThrow("no AI provider configured");
  });

  it("forwards an ephemeral Gemini provider to generation calls", async () => {
    const ephemeralProvider = {
      provider: "gemini" as const,
      apiKey: "AIza-test-ephemeral-key",
      model: "gemini-3.5-flash-lite",
    };
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 2 }],
      makeBook(2),
      "",
      "en",
      "English",
      { batchSize: 2, synthesis: false }
    );
    generateContent.mockResolvedValue(
      JSON.stringify({
        questions: [
          { chunkId: "C1", question: "Q1", questionType: "short_answer", referenceAnswer: "A1" },
          { chunkId: "C2", question: "Q2", questionType: "short_answer", referenceAnswer: "A2" },
        ],
      })
    );

    const results = await generateQuestionsPerBatch(batches, { ephemeralProvider });

    expect(results).toHaveLength(2);
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0]?.[1]).toMatchObject({ ephemeralProvider });
  });
});
