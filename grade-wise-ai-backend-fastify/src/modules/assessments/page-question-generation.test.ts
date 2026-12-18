import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db/index.js", () => ({ db: { select: vi.fn() } }));

const generateContent = vi.fn<(prompt: string, options?: { maxOutputTokens?: number }) => Promise<string>>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (prompt: string, options?: { maxOutputTokens?: number }) =>
    generateContent(prompt, options),
}));

import {
  buildPageQuestionBatches,
  buildPageQuestionPrompts,
  describePageQuestionPrompts,
  generateQuestionsPerPage,
  parsePageQuestionBatchResponse,
  teacherRequestedSynthesis,
} from "./page-question-generation.js";
import { assignPagesToQuestions, type BookIdentityCard, type SourcePage } from "./source-pages.js";
import type { QuestionBlockLike } from "./question-generation.js";

function makeBook(pageCount: number): SourcePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    text: `UNIQUE-PAGE-${i + 1}-TEXT`,
  }));
}

function makeCard(overrides: Partial<BookIdentityCard> = {}): BookIdentityCard {
  return {
    title: "Designing Data-Intensive Applications",
    coreThesis: "Data systems trade consistency against availability. Good design starts from those trade-offs.",
    keyTerms: ["replication", "partitioning", "transactions"],
    chapterMap: [{ chapter: "Ch. 1 – Reliability", summary: "Reliable systems keep working when things go wrong." }],
    ...overrides,
  };
}

const twentyBlocks: QuestionBlockLike[] = [
  { questionType: "multiple_choice", questionCount: 10, numOptions: 4 },
  { questionType: "short_answer", questionCount: 10 },
];

describe("teacherRequestedSynthesis", () => {
  it("detects synthesis instructions", () => {
    expect(teacherRequestedSynthesis("Include cross-chapter synthesis questions")).toBe(true);
    expect(teacherRequestedSynthesis("Compare the two themes across chapters")).toBe(true);
    expect(teacherRequestedSynthesis("Focus on definitions")).toBe(false);
  });
});

describe("buildPageQuestionBatches", () => {
  it("batches 20 questions into 2 calls and sends the BookIdentityCard once per prompt", () => {
    const card = makeCard();
    const pages = makeBook(20).map((page, index) => ({
      ...page,
      bookIdentity: card,
      sectionBreadcrumb: `Ch. ${Math.floor(index / 10) + 1} – Topic ${Math.floor(index / 10) + 1}`,
    }));

    const batches = buildPageQuestionBatches(twentyBlocks, pages, "Focus on basics", "en", "English");

    expect(batches).toHaveLength(2);
    expect(batches.map((batch) => batch.items.length)).toEqual([10, 10]);
    for (const batch of batches) {
      expect(batch.prompt.match(/\[BOOK CARD\]/g)).toHaveLength(1);
      expect(batch.prompt.indexOf("[BOOK CARD]")).toBeLessThan(batch.prompt.indexOf("=== CHUNK C1"));
      expect(batch.prompt).toContain("=== CHUNK C1");
      expect(batch.prompt).toContain("=== CHUNK C10");
      expect(batch.prompt.match(/\[SECTION\]/g)).toHaveLength(10);
    }

    // Chunks stay mapped to the page assigned to each question.
    expect(batches[0]?.items[0]?.chunkId).toBe("C1");
    expect(batches[0]?.items[0]?.page.pageNumber).toBe(1);
    expect(batches[1]?.items[0]?.chunkId).toBe("C1");
    expect(batches[1]?.items[0]?.page.pageNumber).toBe(11);
    expect(batches[0]?.items.map((item) => item.block.questionType).slice(0, 10)).toEqual(
      Array.from({ length: 10 }, () => "multiple_choice")
    );
    expect(batches[1]?.items.every((item) => item.block.questionType === "short_answer")).toBe(true);
  });

  it("keeps a breadcrumb and cleaned body text for every labeled chunk", () => {
    const card = makeCard();
    const pages = makeBook(3).map((page, index) => ({
      ...page,
      bookIdentity: card,
      sectionBreadcrumb: `Ch. ${index + 1} – Topic`,
    }));
    const [batch] = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 3 }],
      pages,
      "",
      "en",
      "English",
      { synthesis: false }
    );

    expect(batch?.prompt).toContain("[SECTION] Ch. 1 – Topic");
    expect(batch?.prompt).toContain("[SECTION] Ch. 2 – Topic");
    expect(batch?.prompt).toContain("UNIQUE-PAGE-1-TEXT");
    expect(batch?.prompt).toContain("UNIQUE-PAGE-3-TEXT");
    expect(batch?.prompt.match(/\[BOOK CARD\]/g)).toHaveLength(1);
  });

  it("honors a configurable batch size and defaults to 10 chunks per call", () => {
    const pages = makeBook(12);
    const defaultBatches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 12 }],
      pages,
      "",
      "en",
      "English"
    );
    expect(defaultBatches.map((batch) => batch.items.length)).toEqual([10, 2]);

    const smallBatches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 12 }],
      pages,
      "",
      "en",
      "English",
      { batchSize: 5 }
    );
    expect(smallBatches.map((batch) => batch.items.length)).toEqual([5, 5, 2]);
  });

  it("exposes buildPageQuestionPrompts as the batched builder", () => {
    const pages = makeBook(2);
    const batches = buildPageQuestionPrompts(
      [{ questionType: "short_answer", questionCount: 2 }],
      pages,
      "",
      "en",
      "English"
    );
    expect(batches).toHaveLength(1);
    expect(batches[0]?.items).toHaveLength(2);
  });

  it("marks the last two questions for cross-chapter synthesis when a chapterMap exists", () => {
    const card = makeCard();
    const pages = makeBook(6).map((page, index) => ({
      ...page,
      bookIdentity: card,
      chapterIndex: Math.floor(index / 2),
      sectionBreadcrumb: `Ch. ${Math.floor(index / 2) + 1} – Topic`,
    }));

    const [batch] = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 6 }],
      pages,
      "",
      "en",
      "English"
    );

    const items = batch?.items ?? [];
    expect(items[4]?.synthesisWithChunkId).toBeDefined();
    expect(items[5]?.synthesisWithChunkId).toBeDefined();
    expect(items[4]?.synthesisWithChunkId).not.toBe(items[4]?.chunkId);
    expect(items[4]?.page.chapterIndex).not.toBe(
      items.find((item) => item.chunkId === items[4]?.synthesisWithChunkId)?.page.chapterIndex
    );
    expect(batch?.prompt).toContain("[SYNTHESIS]");
    expect(batch?.prompt).toContain("rubricPoints must include criteria grounded in both");
  });

  it("enables synthesis when the teacher asks for it and can be disabled explicitly", () => {
    const pages = makeBook(4);
    const requested = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 4 }],
      pages,
      "Write synthesis questions connecting chapters",
      "en",
      "English"
    );
    expect(requested[0]?.prompt).toContain("[SYNTHESIS]");

    const withCard = pages.map((page) => ({ ...page, bookIdentity: makeCard() }));
    const disabled = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 4 }],
      withCard,
      "",
      "en",
      "English",
      { synthesis: false }
    );
    expect(disabled[0]?.prompt).not.toContain("[SYNTHESIS]");
  });

  it("describes batched prompts with question ranges for the AI Prompt tab", () => {
    const batches = buildPageQuestionBatches(
      [{ questionType: "short_answer", questionCount: 12 }],
      makeBook(12),
      "",
      "en",
      "English"
    );
    const text = describePageQuestionPrompts(batches);
    expect(text).toContain("AI call 1 of 2");
    expect(text).toContain("Questions 1–10");
    expect(text).toContain("AI call 2 of 2");
    expect(text).toContain("Questions 11–12");
  });
});

describe("parsePageQuestionBatchResponse", () => {
  it("maps questions back by chunkId and preserves rubricPoints", () => {
    const items = makeBook(2).map((page, index) => ({
      questionIndex: index,
      block: { questionType: "short_answer", questionCount: 1 },
      page,
      chunkId: `C${index + 1}`,
    }));
    const raw = JSON.stringify({
      questions: [
        {
          chunkId: "C2",
          question: "Second question?",
          questionType: "short_answer",
          referenceAnswer: "Second reference answer",
          rubricPoints: ["Mentions X (1 pt)", "Explains Y (2 pts)"],
        },
        {
          chunkId: "C1",
          question: "First question?",
          questionType: "short_answer",
          referenceAnswer: "First reference answer",
          rubricPoints: ["Mentions A (1 pt)"],
        },
      ],
    });

    const parsed = parsePageQuestionBatchResponse(raw, items);
    expect(parsed.missing).toHaveLength(0);
    expect(parsed.results[0]?.["question_text"]).toBe("First question?");
    expect(parsed.results[0]?.["rubricPoints"]).toEqual(["Mentions A (1 pt)"]);
    expect(parsed.results[0]?.["chunkId"]).toBe("C1");
    expect(parsed.results[0]?.["pageNumber"]).toBe(1);
    expect(parsed.results[1]?.["question_text"]).toBe("Second question?");
    expect(parsed.results[1]?.["rubricPoints"]).toEqual([
      "Mentions X (1 pt)",
      "Explains Y (2 pts)",
    ]);
    expect(parsed.results[1]?.["correct_answer"]).toBe("Second reference answer");
    expect(parsed.results[1]?.["referenceAnswer"]).toBe("Second reference answer");
    expect(parsed.results[1]?.["chunkId"]).toBe("C2");
    expect(parsed.results[1]?.["pageNumber"]).toBe(2);
  });

  it("reports missing chunk indices for the retry path", () => {
    const items = makeBook(3).map((page, index) => ({
      questionIndex: index,
      block: { questionType: "short_answer", questionCount: 1 },
      page,
      chunkId: `C${index + 1}`,
    }));
    const raw = JSON.stringify({
      questions: [
        { chunkId: "C1", question: "Q1", questionType: "short_answer", referenceAnswer: "A1" },
        { chunkId: "C3", question: "Q3", questionType: "short_answer", referenceAnswer: "A3" },
      ],
    });

    const parsed = parsePageQuestionBatchResponse(raw, items);
    expect(parsed.results[1]).toBeNull();
    expect(parsed.missing.map((item) => item.chunkId)).toEqual(["C2"]);
  });

  it("tolerates a fenced JSON object and responses without chunkId in order", () => {
    const items = makeBook(2).map((page, index) => ({
      questionIndex: index,
      block: { questionType: "short_answer", questionCount: 1 },
      page,
      chunkId: `C${index + 1}`,
    }));
    const raw = `\`\`\`json\n${JSON.stringify({
      questions: [
        { question: "First?", questionType: "short_answer", referenceAnswer: "A1" },
        { question: "Second?", questionType: "short_answer", referenceAnswer: "A2" },
      ],
    })}\n\`\`\``;

    const parsed = parsePageQuestionBatchResponse(raw, items);
    expect(parsed.missing).toHaveLength(0);
    expect(parsed.results[0]?.["question_text"]).toBe("First?");
    expect(parsed.results[1]?.["question_text"]).toBe("Second?");
  });
});

describe("generateQuestionsPerPage", () => {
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

    const results = await generateQuestionsPerPage(batches);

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

    const results = await generateQuestionsPerPage(batches);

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

    const results = await generateQuestionsPerPage(batches);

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
    await expect(generateQuestionsPerPage(batches)).rejects.toThrow("no AI provider configured");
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

    const results = await generateQuestionsPerPage(batches, { ephemeralProvider });

    expect(results).toHaveLength(2);
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0]?.[1]).toMatchObject({ ephemeralProvider });
  });
});
