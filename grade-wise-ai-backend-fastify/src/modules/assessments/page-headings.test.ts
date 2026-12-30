import { describe, it, expect } from "vitest";
import { annotateSourcePages } from "./page-headings.js";
import { type SourcePage } from "./source-pages.js";

describe("annotateSourcePages (deterministic section metadata)", () => {
  it("tracks chapter and section headings across pages", () => {
    const pages: SourcePage[] = [
      { pageNumber: 1, sourceName: "DB Book", text: "Chapter 7: Transactions\nDatabases keep..." },
      { pageNumber: 2, sourceName: "DB Book", text: "7.2 Weak Isolation Levels\nSerializable..." },
      { pageNumber: 3, sourceName: "DB Book", text: "Just more prose without headings." },
    ];
    const annotated = annotateSourcePages(pages);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 7 – Transactions");
    expect(annotated[0]?.chapterIndex).toBe(6);
    expect(annotated[1]?.sectionBreadcrumb).toBe(
      "Ch. 7 – Transactions > Weak Isolation Levels"
    );
    expect(annotated[1]?.chapterIndex).toBe(6);
    // Pages without their own heading inherit the current trail.
    expect(annotated[2]?.sectionBreadcrumb).toBe(
      "Ch. 7 – Transactions > Weak Isolation Levels"
    );
    expect(annotated[2]?.chapterIndex).toBe(6);
  });

  it("keeps heading state separate per document", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book A", text: "Chapter 1: Alpha\nA body" },
      { pageNumber: 1, sourceName: "Book B", text: "Chapter 1: Beta\nB body" },
      { pageNumber: 2, sourceName: "Book B", text: "1.1 Beta Section\nMore B" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 1 – Alpha");
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 1 – Beta");
    expect(annotated[2]?.sectionBreadcrumb).toBe("Ch. 1 – Beta > Beta Section");
  });

  it("ignores table-of-contents pages and handles markdown headings", () => {
    const annotated = annotateSourcePages([
      {
        pageNumber: 1,
        sourceName: "Book",
        text: "Table of Contents\nChapter 1: One .... 3\nChapter 2: Two .... 9",
      },
      { pageNumber: 2, sourceName: "Book", text: "# Chapter 1: One\nIntro text" },
      { pageNumber: 3, sourceName: "Book", text: "## 1.1 First Section\nBody text" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBeUndefined();
    expect(annotated[0]?.chapterIndex).toBeUndefined();
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 1 – One");
    expect(annotated[2]?.sectionBreadcrumb).toBe("Ch. 1 – One > First Section");
  });

  it("does not reset the section when a running chapter header repeats", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book", text: "Chapter 3: Deep Dive\n3.1 First Topic\nBody" },
      { pageNumber: 2, sourceName: "Book", text: "Chapter 3: Deep Dive\nMore body" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 3 – Deep Dive > First Topic");
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 3 – Deep Dive > First Topic");
  });

  it("numbers chapters sequentially when headings have no numeric marker", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book", text: "# Introduction\nBody" },
      { pageNumber: 2, sourceName: "Book", text: "# Methods\nBody" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Introduction");
    expect(annotated[0]?.chapterIndex).toBe(0);
    expect(annotated[1]?.sectionBreadcrumb).toBe("Methods");
    expect(annotated[1]?.chapterIndex).toBe(1);
  });
});
