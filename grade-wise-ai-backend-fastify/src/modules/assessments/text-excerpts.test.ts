import { describe, expect, it } from "vitest";
import { chunkText, tidyText } from "./text-excerpts.js";

const repeat = (sentence: (n: number) => string, count: number) => Array.from({ length: count }, (_, i) => sentence(i)).join(" ");

it("removes extra spaces and empty lines, and keeps line breaks", () => {
  expect(tidyText("  a   b \n\n  c\t d\n")).toBe("a b\nc d");
});

describe("chunkText", () => {
  it.each([
    ["English", repeat((n) => `Cell number ${n} makes proteins.`, 200), "."],
    ["Urdu", repeat((n) => `خلیہ نمبر ${n} پروٹین بناتا ہے۔`, 200), "۔"],
    ["Arabic", repeat((n) => `هل تصنع الخلية ${n} البروتين؟`, 200), "؟"],
  ])("keeps whole sentences, similar lengths and all of the text (%s)", (_name, text, end) => {
    const chunks = chunkText(text, 1_200);
    expect(chunks.join(" ")).toBe(text);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(1_200);
      expect(chunk.length).toBeGreaterThan(500);
      expect(chunk.endsWith(end)).toBe(true);
    }
  });

  it("starts a part at a heading where it can", () => {
    const text = `${repeat((n) => `Fact ${n} is true.`, 48)}\n## Osmosis\n${repeat((n) => `Water ${n} moves.`, 40)}`;
    expect(chunkText(text, 1_200)[1]).toMatch(/^## Osmosis/);
  });

  it("handles text without sentences or spaces, and short text", () => {
    expect(chunkText("x".repeat(5_000), 1_200).join("")).toBe("x".repeat(5_000));
    expect(chunkText("short", 1_200)).toEqual(["short"]);
    expect(chunkText(" \n ", 1_200)).toEqual([]);
  });
});
