import test from "node:test";
import assert from "node:assert/strict";
import { splitFormulaRuns, toPlainText } from "./plainMath.js";
import { toPlainText as toPrintedText } from "../../../grade-wise-ai-backend-fastify/src/utils/pdf/plain-math.ts";

const formulasIn = (text) =>
  splitFormulaRuns(toPlainText(text)).filter((run) => run.isFormula).map((run) => run.text);

test("toPlainText", async (t) => {
  const samples = [
    [String.raw`$\frac{1}{2}x^2$`, "(1/2)x²"],
    [String.raw`$\frac{a+b}{\sqrt{c}}$`, "(a+b)/(√c)"],
    [String.raw`\(E = mc^{2}\)`, "E = mc²"],
    [String.raw`$10^{-4}$ m`, "10⁻⁴ m"],
    [String.raw`$\text{H}_2\text{O}$`, "H₂O"],
    [String.raw`90^\circ and \theta \leq \pi`, "90° and θ ≤ π"],
    [String.raw`$\sqrt[3]{27}$`, "∛27"],
    [String.raw`$$\sum_{i=1}^{n} x_i$$`, "∑ᵢ₌₁ⁿ xᵢ"],
    [String.raw`پانی کا فارمولا $H_2O$ ہے`, "پانی کا فارمولا H₂O ہے"],
    ["x^2 + H_2O", "x² + H₂O"],
    ["**bold** word", "bold word"],
    ["It costs $5 and $10.", "It costs $5 and $10."],
    ["my_var_1 = a ^ b", "my_var_1 = a ^ b"],
    ["2**3**2", "2**3**2"],
    [String.raw`C:\temp`, String.raw`C:\temp`],
  ];
  for (const [code, plain] of samples) {
    await t.test(`turns ${code} into ${plain}, as on a printed paper`, () => {
      assert.equal(toPlainText(code), plain);
      assert.equal(toPrintedText(code), plain);
    });
  }
});

test("splitFormulaRuns", async (t) => {
  await t.test("keeps all of the text", () => {
    for (const text of ["", "الناتج (حيث x + 1 = 2)، ثم -5.", "پہلا = x² + 1\nدوسرا: y - 3؟", "Plain."]) {
      assert.equal(splitFormulaRuns(text).map((run) => run.text).join(""), text);
    }
  });

  await t.test("finds the formulas of right-to-left sentences, without the punctuation around them", () => {
    assert.deepEqual(formulasIn(String.raw`احسب $\frac{1}{2}x^2 + 3$.`), ["(1/2)x² + 3"]);
    assert.deepEqual(formulasIn("احسب القيمة (حيث x + 1 = 2) الآن"), ["x + 1 = 2"]);
    assert.deepEqual(formulasIn("المساحة = $x^2 + 1$"), ["x² + 1"]);
    assert.deepEqual(formulasIn("القوة - F = ma"), ["F = ma"]);
    assert.deepEqual(formulasIn("حاصل ۲ + ۳ = ۵ است"), ["۲ + ۳ = ۵"]);
    assert.deepEqual(formulasIn("درجہ -5 یا نقطہ (3, 4) ہے"), ["-5", "(3, 4)"]);
  });

  await t.test("leaves words, numbers and ranges to the sentence", () => {
    for (const text of ["الصفحات 5-10 من الكتاب", "تأسست NASA عام 1958.", "٣ + ٤", "What is light?", "5-10"]) {
      assert.deepEqual(formulasIn(text), [], text);
    }
  });

  await t.test("treats an answer that is only a formula as one", () => {
    assert.deepEqual(formulasIn("$3x - 2$"), ["3x - 2"]);
    assert.deepEqual(formulasIn("-5"), ["-5"]);
  });
});
