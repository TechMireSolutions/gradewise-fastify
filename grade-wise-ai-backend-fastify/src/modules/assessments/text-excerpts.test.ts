import { describe, expect, it } from "vitest";
import { splitText, takeExcerpt, tidyText } from "./text-excerpts.js";

const repeat = (sentence: (n: number) => string, count: number) => Array.from({ length: count }, (_, i) => sentence(i)).join(" ");

it("removes extra spaces and empty lines, and keeps line breaks", () => {
  expect(tidyText("  a   b \n\n  c\t d\n")).toBe("a b\nc d");
});

describe("takeExcerpt", () => {
  it.each([
    ["English", repeat((n) => `Cell number ${n} makes proteins.`, 100), "."],
    ["Urdu", repeat((n) => `خلیہ نمبر ${n} پروٹین بناتا ہے۔`, 100), "۔"],
    ["Arabic", repeat((n) => `هل تصنع الخلية ${n} البروتين؟`, 100), "؟"],
  ])("keeps whole sentences within the limit (%s)", (_name, text, end) => {
    const starts = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const excerpt = takeExcerpt(text, 400, () => i / 20);
      expect(excerpt.length).toBeLessThanOrEqual(400);
      expect(excerpt.length).toBeGreaterThan(200);
      expect(excerpt.endsWith(end)).toBe(true);
      expect(excerpt.split(" ")[0]).toBe(text.split(" ")[0]);
      starts.add(excerpt.slice(0, 40));
    }
    expect(starts.size).toBeGreaterThan(5);
  });

  it("can reach the start and the end of a page", () => {
    const text = repeat((n) => `Fact ${n} is true.`, 60);
    expect(takeExcerpt(text, 300, () => 0)).toMatch(/^Fact 0 /);
    expect(takeExcerpt(text, 300, () => 0.999)).toMatch(/Fact 59 is true\.$/);
  });

  it("handles text without sentences or spaces", () => {
    expect(takeExcerpt("x".repeat(5_000), 1_200)).toHaveLength(1_200);
    expect(takeExcerpt("row a b\n".repeat(400), 1_000, () => 0.5)).toMatch(/^row a b\n/);
    expect(takeExcerpt("short", 1_200)).toBe("short");
  });
});

it("splits a text without losing any of it", () => {
  const text = repeat((n) => `Fact ${n} is true.`, 300);
  const parts = splitText(text, 4, 500);
  expect(parts).toHaveLength(4);
  expect(parts.join(" ")).toBe(text);
  expect(splitText("", 4, 500)).toEqual([]);
});
