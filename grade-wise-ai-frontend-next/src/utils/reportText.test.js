import test from "node:test";
import assert from "node:assert/strict";
import { chooseReportFonts, getLineParts } from "./reportText.js";

test("a report loads only the fonts that its text needs", () => {
  assert.deepEqual(chooseReportFonts("Café costs 5 – 10 €", false), { main: undefined, hasExtraSymbols: false });
  assert.equal(chooseReportFonts("H₂O ≤ 5π", false).main, "DejaVuSans");
  assert.deepEqual(chooseReportFonts("قوت کی اکائی؟ F = ma", true), { main: "NotoSansArabic", hasExtraSymbols: false });
  assert.equal(chooseReportFonts("اگر x² ہو", true).hasExtraSymbols, true);
});

test("formulas in a right-to-left line are drawn by themselves, in the font that has them", () => {
  const parts = getLineParts("اگر x² ≤ 5π ہو");
  assert.equal(parts.map((part) => part.text).join(""), "اگر x² ≤ 5π ہو");
  assert.deepEqual(parts.find((part) => part.needsSymbols), { text: "x² ≤ 5π", isRtl: false, needsSymbols: true });
  assert.ok(parts.filter((part) => part.isRtl).every((part) => !part.needsSymbols));
});

test("a line read from the left keeps the order of its words around Arabic ones", () => {
  const parts = getLineParts("1. Translate سلام دنیا and solve x² = 4.", false);
  assert.deepEqual(parts.map(({ text, isRtl }) => [text, isRtl]).slice(0, 2), [["1. Translate ", false], ["سلام دنیا", true]]);
  assert.equal(parts.map((part) => part.text).join(""), "1. Translate سلام دنیا and solve x² = 4.");
  assert.equal(parts.filter((part) => part.isRtl).length, 1);
});

test("the full stop of a right-to-left sentence follows a formula that wrapped onto its own line", () => {
  const texts = (...args) => getLineParts(...args).map((part) => part.text);
  assert.deepEqual(texts("F = ma."), ["F = ma", "."]);
  assert.deepEqual(texts("x² + y² = 2.5"), ["x² + y² = 2.5"]);
  assert.deepEqual(texts("F = ma.", true, true), ["F = ma."], "an answer typed in English stays as typed");
  assert.deepEqual(texts("F = ma.", false), ["F = ma."]);
});
