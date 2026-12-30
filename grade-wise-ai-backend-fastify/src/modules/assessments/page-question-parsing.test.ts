import { describe, it, expect, vi } from "vitest";

vi.mock("../../db/index.js", () => ({ db: { select: vi.fn() } }));

const generateContent = vi.fn<(prompt: string, options?: { maxOutputTokens?: number }) => Promise<string>>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (prompt: string, options?: { maxOutputTokens?: number }) =>
    generateContent(prompt, options),
}));
import { parsePageQuestionBatchResponse } from "./page-question-parsing.js";
import { type SourcePage } from "./source-pages.js";

function makeBook(pageCount: number): SourcePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    text: `UNIQUE-PAGE-${i + 1}-TEXT`,
  }));
}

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
