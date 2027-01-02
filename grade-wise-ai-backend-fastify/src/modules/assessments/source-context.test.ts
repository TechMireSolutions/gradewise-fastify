import { expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ links: [] as string[], stored: new Map<string, unknown>(), prompt: null as string | null, ask: vi.fn(), card: vi.fn(), read: vi.fn() }));
vi.mock("../../db/index.js", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [{ externalLinks: mocks.links, prompt: mocks.prompt }] }) }) }) },
}));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.ask }));
vi.mock("../../lib/redis.js", () => ({ getRedis: () => null }));
vi.mock("./book-identity.service.js", () => ({ getExternalBookIdentity: mocks.card }));
vi.mock("./source-links.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./source-links.js")>()),
  readSourceLinkForExam: mocks.read,
}));

vi.mock("./source-store.js", () => ({ loadStoredSources: async () => mocks.stored }));

import { gatherAssessmentContext } from "./source-context.js";

it("writes from the clean text of every link, and knows the book from its original pages", async () => {
  const card = { title: "Heat", coreThesis: "", keyTerms: [], chapterMap: [] };
  const lesson = "Heat moves from warm to cold places. ".repeat(10).trim();
  mocks.links = ["https://a.example/book.pdf", "https://b.example", "https://c.example"];
  mocks.card.mockResolvedValue(card);
  mocks.read.mockImplementation(async (url: string) => {
    if (url.includes("a.example")) {
      const pages = ["Contents\nChapter 1 Heat ... 2", `Chapter 1 Heat\nMy header\n${lesson}`, ""];
      return { type: "pages", name: "book.pdf", pages, cleanPages: ["", lesson, ""], skippedPages: 1, unreadPages: [] };
    }
    if (url.includes("b.example")) return { type: "text", name: "Site", text: `# Ice\n${"Ice is frozen water. ".repeat(100)}` };
    throw new Error("offline");
  });

  const { assignments, coverage, failedLinks } = await gatherAssessmentContext(1, [{ questionCount: 3 }]);
  expect(assignments[0]).toMatchObject({ pageNumber: 2, text: lesson, bookIdentity: card, sectionBreadcrumb: "Ch. 1 – Heat" });
  expect(assignments.slice(1)).toMatchObject([{ isWebPage: true, sourceName: "Site" }, { isWebPage: true }]);
  expect(coverage).toEqual({ unit: "parts", available: 3, used: 3, questionsRequested: 3 });
  expect(failedLinks).toHaveLength(1);
  expect(mocks.card.mock.calls[0]?.[1]).toHaveLength(2);
  expect(JSON.stringify(mocks.card.mock.calls[0]?.[1])).toContain("My header");
});

it("tells the instructor which damaged pages were left out, and why", async () => {
  mocks.links = ["https://a.example/canva.pdf"];
  mocks.card.mockResolvedValue(null);
  const lesson = "Heat moves from warm to cold places. ".repeat(10).trim();
  mocks.read.mockResolvedValue({ type: "pages", name: "canva.pdf", pages: [lesson, "", "", ""], cleanPages: [lesson, "", "", ""], skippedPages: 0, unreadPages: [2, 3, 4], unreadReason: "no_reader" });
  const key = { provider: "gemini", apiKey: "k", model: "m" } as const;
  const { assignments, coverage } = await gatherAssessmentContext(1, [{ questionCount: 1 }], key);
  expect(assignments).toMatchObject([{ pageNumber: 1 }]);
  expect(coverage.warning).toContain("“canva.pdf”: pages 2–4 are pictures or have damaged letters");
  expect(coverage.warning).toContain("needs a Gemini, OpenAI, Claude or Mistral key");
  // Whoever pays for the exam also pays for reading its pages.
  expect(mocks.read).toHaveBeenLastCalledWith("https://a.example/canva.pdf", key);
});

it("writes only from the pages that the instructions ask for, in any language", async () => {
  const lesson = (topic: string) => `${topic} is explained here. `.repeat(12).trim();
  const pages = ["Heat", "Fasting", "Ice", "Fasting", "Light"].map(lesson);
  mocks.links = ["https://a.example/topics.pdf"];
  mocks.prompt = "صرف روزے کے بارے میں";
  mocks.card.mockResolvedValue(null);
  mocks.read.mockResolvedValue({ type: "pages", name: "topics.pdf", pages, cleanPages: pages, skippedPages: 0, unreadPages: [] });
  const key = { provider: "gemini", apiKey: "k", model: "m" } as const;
  mocks.ask.mockResolvedValue('{"exam":{"topics":[{"about":"Fasting","count":null,"pages":["P2","P4"]}],"avoid":[],"connect":1}}');

  const { assignments, focus, coverage } = await gatherAssessmentContext(1, [{ questionCount: 2 }], key);
  expect(assignments.map(({ pageNumber }) => pageNumber)).toEqual([2, 4]);
  expect(focus).toEqual([{}, { isConnected: true }]);
  expect(coverage.warning).toBeUndefined();
  expect(mocks.ask).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("صرف روزے"), expect.objectContaining({ ephemeralProvider: key }));
});

it("writes from what was stored, and leaves out what is still being read", async () => {
  const lesson = "Heat moves from warm to cold places. ".repeat(10).trim();
  mocks.links = ["https://a.example/book.docx", "https://b.example/lesson.mp3"];
  mocks.read.mockClear();
  mocks.stored = new Map<string, unknown>([
    ["https://a.example/book.docx", { content: { type: "text", kind: "word", name: "book.docx", text: lesson } }],
    ["https://b.example/lesson.mp3", { failed: { url: "https://b.example/lesson.mp3", reason: "still_reading", message: "", isTemporary: true } }],
  ]);
  const { assignments, failedLinks } = await gatherAssessmentContext(1, [{ questionCount: 1 }]);
  expect(assignments[0]).toMatchObject({ sourceName: "book.docx", text: lesson });
  expect(failedLinks).toMatchObject([{ isTemporary: true }]);
  expect(mocks.read).not.toHaveBeenCalled();
});
