import test from "node:test";
import assert from "node:assert/strict";
import { fromDurationParts, toDurationParts } from "./durationParts.js";

test("seconds become minutes and seconds, and the same seconds again", () => {
  for (const [total, minutes, seconds] of [[45, "0", "45"], ["90", "1", "30"], [600, "10", "0"], [10_800, "180", "0"]]) {
    assert.deepEqual(toDurationParts(total), { minutes, seconds });
    assert.equal(fromDurationParts({ minutes, seconds }), String(total));
  }
});

test("one empty input counts as 0, and two as no time", () => {
  assert.equal(fromDurationParts({ minutes: "2", seconds: "" }), "120");
  assert.equal(fromDurationParts({ minutes: "", seconds: "30" }), "30");
  assert.equal(fromDurationParts({ minutes: "", seconds: " " }), "");
  for (const nothing of ["", null, undefined, "x"]) assert.deepEqual(toDurationParts(nothing), { minutes: "", seconds: "" });
});

test("parts of a minute and more than 59 seconds are understood", () => {
  assert.equal(fromDurationParts({ minutes: "1.1", seconds: "" }), "66");
  assert.equal(fromDurationParts({ minutes: "1", seconds: "90" }), "150");
  assert.deepEqual(toDurationParts(-5), { minutes: "0", seconds: "-5" });
});
