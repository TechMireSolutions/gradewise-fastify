import assert from "node:assert/strict";
import { test } from "node:test";
import { describeKind, describePart, describeStatus, matchSources } from "./sources.js";

test("describes the state and kind of a source", () => {
  assert.equal(describeStatus({ status: "reading", progress: 40 }).label, "Reading 40%");
  assert.equal(describeStatus({ status: "reading", progress: 0 }).label, "Reading");
  assert.equal(describeKind({ kind: "recording", minutes: 1 }), "Recording · 1 minute");
  assert.equal(describeKind({ kind: "pdf", minutes: null }), "PDF");
  assert.equal(describeKind({ kind: null, minutes: null }), "");
});

test("says who left a part out", () => {
  assert.equal(describePart({ reason: null, is_used: true, is_chosen: false }), null);
  assert.equal(describePart({ reason: "menu", is_used: false, is_chosen: false }), "Menu");
  assert.equal(describePart({ reason: "menu", is_used: true, is_chosen: true }), "Brought back by you");
  assert.equal(describePart({ reason: null, is_used: false, is_chosen: true }), "Left out by you");
});

test("keeps links without a stored source", () => {
  const source = { id: 1, url: "https://a.example" };
  assert.deepEqual(matchSources(["https://b.example", "https://a.example", "https://a.example"], [source]), [
    { url: "https://b.example", source: null },
    { url: "https://a.example", source },
  ]);
});
