import { describe, expect, it } from "vitest";
import { cleanPages } from "./content-cleaning.js";

const text = (n: number) => `Water boils at sea level when it is hot. Lesson ${n} explains why.\nIce floats on it\nx = 2y + ${n}\nSalt | 5 | 7`;
const references = Array.from({ length: 12 }, (_, i) => `[${i + 1}] Author ${i}. A long title. Journal, 20${10 + i}.`).join("\n");
const book = (count: number) => Array.from({ length: count }, (_, i) => `Physics for Schools\n${text(i)}\n${i + 1}`);

describe("cleanPages", () => {
  it("removes repeated headers and page numbers, and nothing else", () => {
    const { pages, skippedPages } = cleanPages(book(8));
    expect(pages).toEqual(Array.from({ length: 8 }, (_, i) => text(i)));
    expect(skippedPages).toBe(0);
  });

  it("finds the headers of each chapter in a long book", () => {
    const pages = Array.from({ length: 200 }, (_, i) => `Chapter header ${"abcdefghij"[Math.floor(i / 20)]}\n${text(i)}`);
    expect(cleanPages(pages).pages.join("\n")).not.toContain("Chapter header");
  });

  it("keeps similar numbered lines that are content", () => {
    const pages = Array.from({ length: 6 }, (_, i) => `Heading ${"abcdef"[i]} here\nQuestion ${i + 1}\n${text(i)}\nThe end of topic ${"abcdef"[i]}`);
    expect(cleanPages(pages).pages[2]).toContain("Question 3");
  });

  it("removes lines with only an address, and joins words split at a line end", () => {
    const [page] = cleanPages([`author@school.edu\nhttps://school.edu/x\nPhoto-\nsynthesis needs light.\nWrite to me@x.org today.`]).pages;
    expect(page).toBe("Photosynthesis needs light.\nWrite to me@x.org today.");
  });

  it.each(["References", "7 Bibliography", "حوالہ جات", "المراجع", "منابع"])("leaves out pages under %s until the next chapter", (heading) => {
    const { pages, skippedPages } = cleanPages([
      ...book(8),
      `Last words.\n${heading}\n${references}`,
      references,
      `${references}\nChapter 2 Heat\n${text(50)}`,
      ...book(3),
    ]);
    expect(pages[8]).toBe("Last words.");
    expect(pages[9]).toBe("");
    expect(pages[10]).toBe(`Chapter 2 Heat\n${text(50)}`);
    expect(pages[11]).toContain("Water boils");
    expect(skippedPages).toBe(1);
  });

  it("goes on after an index or a list when ordinary text returns", () => {
    const { pages } = cleanPages([...book(4), `Index\n${"Atom, 12\nBoiling, 40, 41\n".repeat(6)}`, text(9)]);
    expect(pages[4]).toBe("");
    expect(pages[5]).toBe(text(9));
  });

  it("keeps the original text when almost everything would be removed", () => {
    const pages = [`References\n${references}`, references];
    expect(cleanPages(pages)).toEqual({ pages, skippedPages: 0 });
  });

  it("keeps the number of pages, and stays fast on a very long book", () => {
    const start = performance.now();
    expect(cleanPages(["", ...book(3_000)]).pages).toHaveLength(3_001);
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});
