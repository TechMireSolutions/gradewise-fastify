import test from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { chooseReportFonts, getLineParts, shapeArabic } from "./reportText.js";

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

test("vowel marks do not change the shape of the letters they stand on", () => {
  const doc = new jsPDF();
  const withoutMarks = (text) => text.replace(/\p{Mn}/gu, "");
  for (const word of ["دیوانِ غالب", "دستِ صبا", "بانگِ درا", "اُن", "اقبالؒ", "عِلْمُ الحِسَابِ", "سَلَامٌ", "گُلِستان"]) {
    const shaped = shapeArabic(doc, word);
    assert.equal(withoutMarks(shaped), shapeArabic(doc, withoutMarks(word)), word);
    assert.equal(shaped.match(/\p{Mn}/gu).length, word.match(/\p{Mn}/gu).length, `${word} keeps its marks`);
  }
  assert.equal(shapeArabic(doc, "اُن"), "\uFE8D\u064F\uFEE5", "the mark stays on its letter");
  assert.equal(shapeArabic(doc, "F = ma"), "F = ma");
});
