import { describe, expect, it } from "vitest";
import { parseAiJson } from "./parse-json.js";

describe("parseAiJson", () => {
  it.each([
    ["plain JSON", '{"a":1}', { a: 1 }],
    ["a code fence", '```json\n[1,2]\n```', [1, 2]],
    ["an object inside prose", 'Here you go: {"a":1} Enjoy!', { a: 1 }],
    ["an array of objects inside prose", 'Result: [{"a":1},{"a":2}].', [{ a: 1 }, { a: 2 }]],
    ["a reply that was cut off", '{"a":[1,', undefined],
    ["no JSON", "sorry", undefined],
  ])("reads %s", (_name, raw, expected) => {
    expect(parseAiJson(raw)).toEqual(expected);
  });
});
