import { expect, it } from "vitest";
import { addShown, findGaps, findNewLines, mergeLines, readLines } from "./recording-lines.js";

const section = { from: 2400, to: 3000 };
const times = (reply: string, part = section) => readLines(reply, part).map(({ at }) => at);

it("reads the time of each line, in the digits of any language", () => {
  expect(readLines("[00:40:05] Cells\nare small.\n[00:40:20] They divide.", section)).toEqual([
    { at: 2405, text: "Cells" },
    { at: 2405, text: "are small." },
    { at: 2420, text: "They divide." },
  ]);
  expect(readLines("[۰۴:۱۵] خلیہ چھوٹا ہے۔", { from: 0, to: 600 })).toEqual([{ at: 255, text: "خلیہ چھوٹا ہے۔" }]);
});

it("puts times right that count from elsewhere", () => {
  // From the start of the section.
  expect(times("[00:20] a\n[09:50] b")).toEqual([2420, 2990]);
  // Real reply of Gemini: 40:00 written as 04:00.
  expect(times("[04:00] a\n[13:59] b")).toEqual([2400, 2999]);
});

it("is not misled by one wrong time", () => {
  expect(times("[40:10] a\n[59:59] b\n[40:30] c\n[02:00] d\n[41:00] e")).toEqual([2410, 2410, 2430, 2430, 2460]);
});

it("finds the longest gaps, also at the start, at the end and when nothing was heard", () => {
  const lines = [700, 760, 1000, 1060].map((at) => ({ at, text: "x" }));
  const part = { from: 0, to: 1200 };
  expect(findGaps(lines, part, 3)).toEqual([{ from: 0, to: 700 }, { from: 760, to: 1000 }, { from: 1060, to: 1200 }]);
  expect(findGaps(lines, part, 1)).toEqual([{ from: 0, to: 700 }]);
  expect(findGaps([], part, 3)).toEqual([part]);
  expect(mergeLines(lines, [{ at: 800, text: "y" }]).map(({ at }) => at)).toEqual([700, 760, 800, 1000, 1060]);
});

it("leaves no part of a time in the text", () => {
  const start = { from: 0, to: 60 };
  for (const mark of ["[00:00:12:4]", "[00:12.4]", "[00:12 - 00:15]", "[0:00:12]", "00:12", "[00:12]:"]) {
    expect(readLines(`${mark} 4 cells [?] divide.`, start), mark).toEqual([{ at: 12, text: "4 cells [?] divide." }]);
  }
  expect(readLines("3:1 is the ratio.", start)).toEqual([{ at: 0, text: "3:1 is the ratio." }]);
});

it("never puts what is shown into the middle of a sentence", () => {
  const said = [{ at: 0, text: "Cells are" }, { at: 15, text: "small." }, { at: 30, text: "They divide." }];
  const shown = [{ at: 5, text: "The cell" }, { at: 5, text: "Smallest unit" }, { at: 40, text: "Mitosis" }];
  expect(addShown(said, shown)).toEqual(["Cells are", "small.", "On screen: The cell / Smallest unit", "They divide.", "On screen: Mitosis"]);
  expect(addShown([], shown)).toEqual(["On screen: The cell / Smallest unit", "On screen: Mitosis"]);
});

it("adds only what was not heard before, also when wrong times looked like a gap", () => {
  const line = (at: number, text: string) => ({ at, text });
  const known = [line(0, "If you had to think back, which day would that be?"), line(20, "I saw an amoeba in a drop of pond water.")];
  expect(findNewLines(known, [line(90, "I saw an amoeba in a drop of pond water."), line(95, "Yes.")])).toEqual([]);
  const missed = [line(100, "All living things are made of cells."), line(110, "خلیہ زندگی کی بنیادی اکائی ہے۔")];
  // The end of what was heard is often said again at the start of the gap.
  expect(findNewLines(known, [line(95, "an amoeba in a drop of pond water."), ...missed, line(120, "Yes.")])).toEqual([...missed, line(120, "Yes.")]);
  expect(findNewLines([], missed)).toEqual(missed);
});
