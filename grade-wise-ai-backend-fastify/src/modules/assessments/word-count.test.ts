import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countWords, takeWords } from "./word-count.js";

/** The frontend tests its own counter with the same file. */
const cases = JSON.parse(readFileSync(new URL("./word-count.cases.json", import.meta.url), "utf8")) as Array<{ text: string; words: number }>;

describe("countWords", () => {
  it.each(cases)("$words in %j", ({ text, words }) => expect(countWords(text)).toBe(words));
});

describe("takeWords", () => {
  it("keeps the first words as they were written", () => {
    expect(takeWords("One two\n\nthree  four", 3)).toBe("One two\n\nthree");
    expect(takeWords("One two", 5)).toBe("One two");
    expect(takeWords("   ", 5)).toBe("");
  });

  it("cuts text without spaces too", () => {
    expect(takeWords("x".repeat(5000), 50)).toHaveLength(1000);
  });
});
