import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { calculate, isResultOf, readNumber } from "./numbers.js";

/** The exam screen reads numbers by the same rules, and is tested with the same file. */
const cases = JSON.parse(readFileSync(new URL("./numbers.cases.json", import.meta.url), "utf8")) as {
  numbers: Array<[string, number]>;
  notNumbers: string[];
};

describe("readNumber", () => {
  it.each<[unknown, number]>([...cases.numbers, [7, 7]])("reads %j", (text, number) => expect(readNumber(text)).toBeCloseTo(number, 25));
  it.each<unknown>([...cases.notNumbers, null, undefined])("refuses %j", (text) => expect(readNumber(text)).toBeNull());
});

describe("calculate", () => {
  it.each<[string, number]>([
    ["0.5*9.8*2^2", 19.6], ["2+3*4", 14], ["(2+3)*4", 20], ["-2^2", -4], ["2^-1", 0.5], ["2^3^2", 512], ["10-4-3", 3], ["12/4/3", 1],
    ["sqrt(16) + 1", 5], ["2*pi", 2 * Math.PI], ["sin(30)", 0.5], ["log10(1000)", 3], ["ln(1)", 0], ["6 × 7 ÷ 2", 21], ["3*4 = 12", 12],
    ["1.6e-19*2", 3.2e-19], ["1,000*3", 3000], ["√(9)", 3], ["5", 5],
  ])("works out %s", (text, result) => expect(calculate(text)).toBeCloseTo(result, 10));

  it.each(["", "2+", "(2", "2)", "x*2", "2 3", "1/0", "sqrt(-1)", "sqrt 4", "constructor(1)", "alert(1)", "1;2", "9".repeat(400)])(
    "refuses %s",
    (text) => expect(calculate(text)).toBeNull()
  );
});

it("accepts a rounded result, but not a wrong or a very rough one", () => {
  expect(isResultOf(3.33, 10 / 3)).toBe(true);
  expect(isResultOf(3.34, 10 / 3)).toBe(false);
  expect(isResultOf(3, 3.4)).toBe(false);
  expect(isResultOf(1.6e-19, 1.602e-19)).toBe(true);
  expect(isResultOf(0, 0)).toBe(true);
});
