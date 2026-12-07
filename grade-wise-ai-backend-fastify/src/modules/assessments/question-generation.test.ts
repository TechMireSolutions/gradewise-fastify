import { describe, it, expect } from "vitest";
import {
  calculatePdfPageBudget,
  countTotalQuestions,
  selectPagesForQuestions,
} from "./question-generation.js";

describe("question-generation PDF page budget", () => {
  it("counts total questions across blocks and defaults to 10 when empty", () => {
    expect(countTotalQuestions([])).toBe(10);
    expect(
      countTotalQuestions([{ questionCount: 5 }, { questionCount: 3 }])
    ).toBe(8);
  });

  it("scales target pages and max chars with question count within bounds", () => {
    expect(calculatePdfPageBudget(1)).toEqual({ targetPages: 2, maxChars: 4000 });
    expect(calculatePdfPageBudget(6)).toEqual({ targetPages: 6, maxChars: 15000 });
    expect(calculatePdfPageBudget(50)).toEqual({
      targetPages: 20,
      maxChars: 45000,
    });
  });

  it("samples pages evenly across a large book instead of sending the whole book", () => {
    const bookPages = Array.from({ length: 100 }, (_, i) => `Page ${i + 1} content`);
    const selected = selectPagesForQuestions(bookPages, 5);

    expect(selected).toHaveLength(5);
    expect(selected[0]).toBe("Page 1 content");
    expect(selected[selected.length - 1]).toBe("Page 100 content");
  });

  it("caps total characters even for a single giant legacy chunk", () => {
    const giantChunk = "A".repeat(100_000);
    const selected = selectPagesForQuestions([giantChunk], 4);

    expect(selected).toHaveLength(1);
    expect(selected[0]?.length).toBe(10_000);
  });
});
