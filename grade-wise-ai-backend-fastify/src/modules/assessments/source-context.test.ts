import { expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ links: [] as string[], card: vi.fn(), read: vi.fn() }));
vi.mock("../../db/index.js", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [{ externalLinks: mocks.links }] }) }) }) },
}));
vi.mock("./book-identity.service.js", () => ({ getExternalBookIdentity: mocks.card }));
vi.mock("./source-links.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./source-links.js")>()),
  readSourceLinkForExam: mocks.read,
}));

import { gatherAssessmentContext } from "./source-context.js";

it("writes from the clean text of every link, and knows the book from its original pages", async () => {
  const card = { title: "Heat", coreThesis: "", keyTerms: [], chapterMap: [] };
  const lesson = "Heat moves from warm to cold places. ".repeat(10).trim();
  mocks.links = ["https://a.example/book.pdf", "https://b.example", "https://c.example"];
  mocks.card.mockResolvedValue(card);
  mocks.read.mockImplementation(async (url: string) => {
    if (url.includes("a.example")) {
      const pages = ["Contents\nChapter 1 Heat ... 2", `Chapter 1 Heat\nMy header\n${lesson}`, ""];
      return { type: "pages", name: "book.pdf", pages, cleanPages: ["", lesson, ""], skippedPages: 1 };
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
