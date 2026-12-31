import { describe, expect, it } from "vitest";
import { analyseContent } from "./content-analysis.js";

describe("analyseContent", () => {
  it.each([
    ["Osmosis is the movement of water through a membrane.", "terms"],
    ["A cell wall refers to the outer layer of a plant cell.", "terms"],
    ["وہ عمل جس سے پودے خوراک بناتے ہیں ضیائی تالیف کہلاتا ہے۔", "terms"],
    ["يُعرف التمثيل الضوئي بأنه عملية صنع الغذاء في النبات.", "terms"],
    ["فتوسنتز عبارت است از ساختن غذا با نور خورشید در گیاه.", "terms"],
    ["The first cells were seen by Hooke in 1665.", "facts"],
    ["یہ واقعہ لاہور میں ۱۹۴۰ کے سال میں پیش آیا تھا۔", "facts"],
    ["Leaves look green because they reflect green light.", "reasons"],
    ["پودا مرجھا جاتا ہے کیونکہ اسے پانی نہیں ملتا۔", "reasons"],
    ["يذبل النبات بسبب نقص الماء في التربة الجافة.", "reasons"],
    ["گیاه پژمرده می‌شود زیرا آب کافی به آن نمی‌رسد.", "reasons"],
  ] as const)("recognises %s", (sentence, kind) => {
    expect(analyseContent([sentence])).toMatchObject({ terms: 0, facts: 0, reasons: 0, [kind]: 1 });
  });

  it("does not take an ordinary sentence for an explained term", () => {
    for (const sentence of ["It is the best known of all the rivers.", "There is a small village near the river.", "## Osmosis is the movement of water"]) {
      expect(analyseContent([sentence]).terms).toBe(0);
    }
  });

  it("counts the parts with enough text", () => {
    const page = "Plants need light and water to grow well. ".repeat(50);
    expect(analyseContent([page, "Biology", "", page])).toMatchObject({ parts: 4 });
    expect(analyseContent(["Biology"])).toMatchObject({ parts: 1, words: 1 });
    expect(analyseContent(["", ""])).toEqual({ parts: 0, words: 0, terms: 0, facts: 0, reasons: 0 });
  });

  it("stays fast on a very long text without full stops", () => {
    const start = performance.now();
    analyseContent(["word ".repeat(600_000), "a is ".repeat(400_000)]);
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});
