import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db/index.js", () => ({ db: { select: vi.fn() } }));

const generateContent = vi.fn<(prompt: string) => Promise<string>>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (prompt: string) => generateContent(prompt),
}));

import {
  buildPageQuestionPrompts,
  describePageQuestionPrompts,
  generateQuestionsPerPage,
} from "./page-question-generation.js";
import { assignPagesToQuestions, type SourcePage } from "./source-pages.js";
import type { QuestionBlockLike } from "./question-generation.js";

function makeBook(pageCount: number): SourcePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    text: `UNIQUE-PAGE-${i + 1}-TEXT`,
  }));
}

const blocks: QuestionBlockLike[] = [
  { questionType: "multiple_choice", questionCount: 6, numOptions: 4 },
  { questionType: "true_false", questionCount: 4 },
];

function pagesMentioned(prompt: string): number[] {
  return [...prompt.matchAll(/UNIQUE-PAGE-(\d+)-TEXT/g)].map((m) => Number(m[1]));
}

describe("buildPageQuestionPrompts", () => {
  it("builds one prompt per question, each containing only its own page", () => {
    const { assignments } = assignPagesToQuestions(makeBook(100), 10);
    const prompts = buildPageQuestionPrompts(blocks, assignments, "Focus on basics", "en", "English");

    expect(prompts).toHaveLength(10);
    prompts.forEach((p, i) => {
      expect(pagesMentioned(p.prompt)).toEqual([assignments[i]?.pageNumber]);
      expect(p.prompt).toContain("Generate exactly 1 ");
      expect(p.prompt).toContain("Focus on basics");
    });
    expect(new Set(prompts.map((p) => p.page.pageNumber)).size).toBe(10);
    expect(prompts.slice(0, 6).every((p) => p.block === blocks[0])).toBe(true);
    expect(prompts.slice(6).every((p) => p.block === blocks[1])).toBe(true);
  });

  it("asks for different parts of a page when a short PDF reuses it", () => {
    const { assignments } = assignPagesToQuestions(makeBook(1), 2);
    const prompts = buildPageQuestionPrompts(
      [{ questionType: "short_answer", questionCount: 2 }],
      assignments,
      "",
      "en"
    );
    expect(prompts[0]?.prompt).toContain("question 1 of 2");
    expect(prompts[1]?.prompt).toContain("question 2 of 2");
  });

  it("labels each AI call for the prompt preview", () => {
    const { assignments } = assignPagesToQuestions(makeBook(3), 2);
    const text = describePageQuestionPrompts(buildPageQuestionPrompts(
      [{ questionType: "short_answer", questionCount: 2 }],
      assignments,
      "",
      "en"
    ));
    expect(text).toContain("AI call 1 of 2");
    expect(text).toContain("AI call 2 of 2");
  });

  it("includes the book card once in each per-question prompt", () => {
    const card = {
      title: "Book",
      coreThesis: "Thesis one. Thesis two.",
      keyTerms: ["alpha", "beta"],
      chapterMap: [{ chapter: "Ch. 1", summary: "Start." }],
    };
    const pages = makeBook(2).map((page) => ({ ...page, bookIdentity: card }));
    const prompts = buildPageQuestionPrompts(
      [{ questionType: "short_answer", questionCount: 2 }],
      pages,
      "",
      "en"
    );

    expect(prompts).toHaveLength(2);
    prompts.forEach((p) => {
      expect(p.prompt.match(/\[BOOK CARD\]/g)).toHaveLength(1);
      expect(p.prompt.indexOf("[BOOK CARD]")).toBeLessThan(
        p.prompt.indexOf(`UNIQUE-PAGE-${p.page.pageNumber}-TEXT`)
      );
    });
  });
});

describe("generateQuestionsPerPage", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("makes one AI call per question and sends each call a single page", async () => {
    generateContent.mockImplementation(async (prompt) => {
      const [page] = pagesMentioned(prompt);
      return JSON.stringify([{ question_text: `Q from page ${page}` }]);
    });
    const { assignments } = assignPagesToQuestions(makeBook(100), 10);
    const prompts = buildPageQuestionPrompts(blocks, assignments, "", "en");

    const results = await generateQuestionsPerPage(prompts);

    expect(generateContent).toHaveBeenCalledTimes(10);
    for (const [prompt] of generateContent.mock.calls) {
      expect(pagesMentioned(prompt)).toHaveLength(1);
    }
    expect(results.map((q) => q?.["question_text"])).toEqual(
      assignments.map((p) => `Q from page ${p.pageNumber}`)
    );
  });

  it("leaves a gap for a failed call and keeps the others", async () => {
    let call = 0;
    generateContent.mockImplementation(async () => {
      call++;
      if (call === 2) throw new Error("rate limited");
      return JSON.stringify([{ question_text: "ok" }]);
    });
    const { assignments } = assignPagesToQuestions(makeBook(10), 3);
    const results = await generateQuestionsPerPage(
      buildPageQuestionPrompts([{ questionType: "short_answer", questionCount: 3 }], assignments, "", "en")
    );
    expect(results.filter((q) => q === null)).toHaveLength(1);
    expect(results.filter((q) => q !== null)).toHaveLength(2);
  });

  it("throws when every call fails", async () => {
    generateContent.mockRejectedValue(new Error("no AI provider configured"));
    const { assignments } = assignPagesToQuestions(makeBook(10), 2);
    await expect(
      generateQuestionsPerPage(
        buildPageQuestionPrompts([{ questionType: "short_answer", questionCount: 2 }], assignments, "", "en")
      )
    ).rejects.toThrow("no AI provider configured");
  });
});
