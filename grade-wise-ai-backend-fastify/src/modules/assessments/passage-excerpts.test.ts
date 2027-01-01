import { describe, expect, it } from "vitest";
import { takeExcerpt, toParagraphs } from "./passage-excerpts.js";
import { countWords } from "./word-count.js";

const sentence = (n: number) => `Sentence number ${n} tells something about the river and its people.`;
const text = Array.from({ length: 12 }, (_, p) => `Opening ${p} begins a new paragraph about one more part of it. ${sentence(p)} ${sentence(p + 100)}`).join("\n");
const plain = (value: string) => value.replace(/\s+/g, " ");

describe("toParagraphs", () => {
  it("joins the lines of a page, and keeps the paragraphs and headings apart", () => {
    const page = "The River\nThe river rises in the high mountains of the\nnorth and runs through the plain for many\nmiles.\nPeople have lived beside it since the earliest\ntimes.";
    expect(toParagraphs(page)).toBe(
      "The River\nThe river rises in the high mountains of the north and runs through the plain for many miles.\nPeople have lived beside it since the earliest times."
    );
  });
});

describe("takeExcerpt", () => {
  it("is word for word, starts a paragraph and ends with a sentence", () => {
    for (let i = 0; i < 20; i++) {
      const excerpt = takeExcerpt([text], 60) ?? "";
      expect(plain(text)).toContain(plain(excerpt));
      expect(excerpt).toMatch(/^Opening/);
      expect(excerpt).toMatch(/people\.$|it\.$/);
      expect(countWords(excerpt)).toBeGreaterThanOrEqual(48);
      expect(countWords(excerpt)).toBeLessThanOrEqual(72);
    }
  });

  it("takes another part for the next passage while there is one", () => {
    const used: string[] = [];
    for (let i = 0; i < 4; i++) used.push(takeExcerpt([text], 40, used) ?? "");
    const openings = used.flatMap((excerpt) => excerpt.match(/Opening \d+/g) ?? []);
    expect(new Set(openings).size).toBe(openings.length);
  });

  it("takes all there is when the text is short, and never a heading at the end", () => {
    expect(takeExcerpt(["# Water\nRain falls on the hills.\nThe Sea"], 200)).toBe("Water\nRain falls on the hills.");
    expect(takeExcerpt([" "], 200)).toBeNull();
  });

  it("cuts text without any punctuation at the length", () => {
    expect(countWords(takeExcerpt([Array(900).fill("word").join(" ")], 100) ?? "")).toBeLessThanOrEqual(120);
  });

  it("knows where Urdu sentences end", () => {
    const urdu = Array(30).fill("دریا پہاڑوں سے نکل کر میدان میں بہتا ہے اور لوگ اس کے کنارے رہتے ہیں۔").join(" ");
    expect(takeExcerpt([urdu], 50)).toMatch(/۔$/);
  });
});
