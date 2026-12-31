import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildSuggestedBlocks,
  combineAnalyses,
  explainType,
  getMaxTotal,
  getRecommendedTotal,
  suggestCounts,
} from "./questionSuggestion.js";

const analysis = (parts, extra = {}) => ({ parts, terms: 0, facts: 0, reasons: 0, ...extra });
const sum = (counts) => Object.values(counts).reduce((total, count) => total + count, 0);

test("the numbers always add up, and no type gets a lone question or more than a block can hold", () => {
  const contents = [analysis(400), analysis(400, { terms: 9 }), analysis(400, { terms: 300, facts: 500, reasons: 200 })];
  for (const content of contents) {
    for (let total = 1; total <= getMaxTotal(content); total++) {
      const counts = suggestCounts(total, content);
      assert.equal(sum(counts), total);
      for (const type of ["true_false", "fill_in_the_blank", "short_answer"]) assert.notEqual(counts[type], 1);
      for (const count of Object.values(counts)) assert.ok(count >= 0 && count <= 50);
      assert.ok(counts.matching <= Math.floor(content.terms / 4));
      assert.ok(total > 50 || counts.multiple_choice === Math.max(...Object.values(counts)));
    }
  }
});

test("the recommended total grows with the content and stays within it", () => {
  assert.deepEqual([1, 7, 10, 25, 49, 90, 5_000].map((parts) => getRecommendedTotal(analysis(parts))), [1, 7, 10, 15, 20, 25, 30]);
  assert.equal(getMaxTotal(analysis(12)), 12);
  assert.equal(getMaxTotal(analysis(5_000)), 200);
});

test("what the content offers changes the mix", () => {
  const plain = suggestCounts(20, analysis(40));
  assert.ok(suggestCounts(20, analysis(40, { facts: 60 })).true_false > plain.true_false);
  assert.ok(suggestCounts(20, analysis(40, { reasons: 60 })).short_answer > plain.short_answer);
  const terms = suggestCounts(20, analysis(40, { terms: 60 }));
  assert.ok(terms.fill_in_the_blank > plain.fill_in_the_blank);
  assert.equal(plain.matching, 0);
  assert.ok(terms.matching > 0);
});

test("several links count together, and failed or unread ones do not count", () => {
  const ok = (value) => ({ ok: true, analysis: value });
  assert.deepEqual(
    combineAnalyses([ok(analysis(3, { terms: 2 })), null, "checking", { ok: false }, ok(analysis(5, { facts: 1 }))]),
    { parts: 8, terms: 2, facts: 1, reasons: 0 }
  );
  assert.equal(combineAnalyses([{ ok: false }, null, { ok: true }]), null);
});

test("the reasons and blocks match the numbers", () => {
  assert.equal(explainType("matching", analysis(9, { terms: 1 })), "1 explained term, too few to match");
  assert.equal(explainType("true_false", analysis(9, { facts: 12 })), "12 sentences with numbers or dates");
  const blocks = buildSuggestedBlocks({ multiple_choice: 6, true_false: 0, matching: 1 });
  assert.deepEqual(blocks.map((block) => [block.questionType, block.questionCount]), [["multiple_choice", 6], ["matching", 1]]);
  assert.equal(new Set(blocks.map((block) => block.id)).size, 2);
});
