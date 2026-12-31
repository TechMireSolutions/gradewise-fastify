import { describe, expect, it } from "vitest";
import { formatPaperDate, formatPaperTime } from "./paper-date.js";
import { findFormulaCode, toPlainText } from "./plain-math.js";

describe("toPlainText", () => {
  it.each([
    [String.raw`$\frac{1}{2}x^2$`, "(1/2)x²"],
    [String.raw`$\frac{3}{4}$ of it`, "3/4 of it"],
    [String.raw`$\frac{a+b}{\sqrt{c}}$`, "(a+b)/(√c)"],
    [String.raw`\(E = mc^{2}\)`, "E = mc²"],
    [String.raw`$10^{-4}$ m`, "10⁻⁴ m"],
    [String.raw`$\text{H}_2\text{O}$`, "H₂O"],
    [String.raw`90^\circ and \theta \leq \pi`, "90° and θ ≤ π"],
    [String.raw`$\sqrt[3]{27}$`, "∛27"],
    ["$x + y = 3$", "x + y = 3"],
    ["x^2 + H_2O", "x² + H₂O"],
    ["**bold** word", "bold word"],
  ])("turns %s into %s", (code, plain) => {
    expect(toPlainText(code)).toBe(plain);
  });

  it.each(["It costs $5 and $10.", "Fill ________ in", "my_var_1 = a ^ b", "2**3**2", "* a list", "C:\\temp"])(
    "leaves %s alone",
    (text) => {
      expect(toPlainText(text)).toBe(text);
    }
  );

  it("finds code that is left", () => {
    expect(findFormulaCode(toPlainText(String.raw`\begin{matrix} \pi`))).toEqual([String.raw`\begin`]);
  });
});

describe("dates on paper", () => {
  it("writes them out in the paper's language", () => {
    expect(formatPaperDate("2026-12-31", "en")).toBe("31 December 2026");
    expect(formatPaperDate("2026-12-31", "ur")).toBe("31 دسمبر 2026");
    expect(formatPaperDate("2026-12-31", "fa")).toContain("دسامبر");
    expect(formatPaperDate("Next Monday", "en")).toBe("Next Monday");
    expect(formatPaperTime("14:30", "en")).toBe("2:30 PM");
    expect(formatPaperTime("00:05", "en")).toBe("12:05 AM");
    expect(formatPaperTime("14:30", "fa")).toBe("14:30");
  });
});
