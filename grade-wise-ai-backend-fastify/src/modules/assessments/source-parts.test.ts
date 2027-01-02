import { describe, expect, it } from "vitest";
import type { SourceContent } from "./source-content.js";
import { keepChoices, splitLines, toParts, toSourceContent } from "./source-parts.js";

const lesson = "Cells are the smallest unit of life, and most of them are far too small to see. ".repeat(3).trim();

describe("splitLines", () => {
  it("never loses or changes text", () => {
    const text = `# Cells\n${lesson}\nHome\nNews\n${Array(30).fill(lesson).join("\n")}\n## End\nx`;
    for (const byShape of [true, false]) expect(splitLines(text, byShape).join("\n")).toBe(text);
  });

  it("separates a menu from the paragraph after it, but not a heading from its text", () => {
    expect(splitLines(`Home\nNews\n${lesson}\n## Parts\nWalls`, true)).toEqual(["Home\nNews", lesson, "## Parts\nWalls"]);
  });
});

describe("toParts", () => {
  const book: SourceContent = {
    kind: "pdf",
    name: "Book",
    type: "pages",
    pages: ["Contents\nChapter 1 Cells ..... 2\nChapter 2 Plants ..... 9", `My header\nA sen-\ntence about cells.\n${lesson}\n2`],
    cleanPages: ["", `A sentence about cells.\n${lesson}`],
    skippedPages: 1,
    unreadPages: [],
  };

  it("shows a page that was left out, but not headers, page numbers or joined words", () => {
    expect(toParts(book)).toEqual([
      { id: 0, page: 1, text: book.type === "pages" ? book.pages[0] : "", dropped: "rules" },
      { id: 1, page: 2, text: `A sentence about cells.\n${lesson}` },
    ]);
  });

  it("gives exams the same source again", () => {
    const stored = { parts: toParts(book), pages: book.type === "pages" ? book.pages : [], unreadPages: [] };
    expect(toSourceContent(book, stored, {})).toEqual(book);
  });

  it("lets the instructor decide against the cleaning", () => {
    const page: SourceContent = { kind: "web_page", name: "Site", type: "text", text: `Hello\n${lesson}`, wholeText: `Buy the book that our school has written!\nHello\n${lesson}` };
    const parts = toParts(page);
    expect(parts.map(({ text, dropped }) => [text, dropped])).toEqual([
      ["Hello", undefined],
      [lesson, undefined],
      ["Buy the book that our school has written!", "rules"],
    ]);
    expect(toSourceContent(page, { parts }, { 0: "drop", 2: "keep" })).toMatchObject({ type: "text", text: `${lesson}\nBuy the book that our school has written!` });
  });
});

it("keeps the instructor's choices about text that is the same after another reading", () => {
  const old = [{ id: 0, page: 0, text: "Menu" }, { id: 1, page: 0, text: "Lesson", dropped: "menu" as const }, { id: 2, page: 0, text: "Gone" }];
  const now = [{ id: 0, page: 0, text: "New" }, { id: 1, page: 0, text: "Menu" }, { id: 2, page: 0, text: "Lesson", dropped: "menu" as const }];
  expect(keepChoices(old, { 0: "drop", 1: "keep", 2: "drop" }, now)).toEqual({ 1: "drop", 2: "keep" });
});
