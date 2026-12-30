import { describe, expect, it } from "vitest";
import { parseTrueFalse } from "./true-false.js";

describe("parseTrueFalse", () => {
  it.each(["True", "✓ TRUE", "yes", "درست", "صواب", "صحیح", "صحيح", "صَحِيح", "نعم", "بله", true])(
    "reads %s as true",
    (value) => expect(parseTrueFalse(value)).toBe(true)
  );

  it.each(["False", "✗ FALSE", "غلط", "خطأ", "خطا", "خاطئ", "نادرست", "غير صحيح", "نہیں", false])(
    "reads %s as false",
    (value) => expect(parseTrueFalse(value)).toBe(false)
  );

  it("resolves combined multi-language labels", () => {
    expect(parseTrueFalse("True / درست / صواب / صحیح")).toBe(true);
    expect(parseTrueFalse("False / غلط / خطأ / غلط")).toBe(false);
  });

  it.each(["", "maybe", "True / False", null, 1])("returns null for %s", (value) =>
    expect(parseTrueFalse(value)).toBeNull()
  );
});
