import { describe, it, expect } from "vitest";
import { alignMatchingColumns, parseMatchAnswerMap } from "./matching-pairs.js";

describe("matching-pairs", () => {
  it("aligns shuffled right items with their matching left item using correct_answer", () => {
    const left = ["Unit Testing", "Version Control", "Continuous Integration", "Debugging"];
    const right = [
      "Records changes to files over time",
      "Identifies and removes errors",
      "Testing individual components in isolation",
      "Merges working copies to a shared mainline",
    ];
    const correctAnswer = JSON.stringify({
      "Unit Testing": "Testing individual components in isolation",
      "Version Control": "Records changes to files over time",
      "Continuous Integration": "Merges working copies to a shared mainline",
      Debugging: "Identifies and removes errors",
    });

    const aligned = alignMatchingColumns(left, right, correctAnswer);
    expect(aligned.leftItems).toEqual(left);
    expect(aligned.rightItems).toEqual([
      "Testing individual components in isolation",
      "Records changes to files over time",
      "Merges working copies to a shared mainline",
      "Identifies and removes errors",
    ]);
    expect(JSON.parse(aligned.correctAnswer ?? "{}")).toEqual({
      "Unit Testing": "Testing individual components in isolation",
      "Version Control": "Records changes to files over time",
      "Continuous Integration": "Merges working copies to a shared mainline",
      Debugging: "Identifies and removes errors",
    });
  });

  it("trims unequal left/right counts so there are no blank rows", () => {
    const aligned = alignMatchingColumns(
      ["A term", "B term", "C term"],
      ["A definition", "B definition", "C definition", "Extra definition"],
      JSON.stringify({ "A term": "A definition", "B term": "B definition", "C term": "C definition" })
    );
    expect(aligned.leftItems).toHaveLength(3);
    expect(aligned.rightItems).toHaveLength(3);
    expect(aligned.rightItems[2]).toBe("C definition");
  });

  it("supports array-of-tuples answer maps and deduplicates items", () => {
    const map = parseMatchAnswerMap(JSON.stringify([["Alpha", "One"], ["Beta", "Two"]]));
    expect(map?.get("alpha")).toBe("One");
    const aligned = alignMatchingColumns(
      ["Alpha", "Beta", "Alpha"],
      ["One", "Two", "Three"],
      JSON.stringify([["Alpha", "One"], ["Beta", "Two"]])
    );
    expect(aligned.leftItems).toEqual(["Alpha", "Beta"]);
    expect(aligned.rightItems).toEqual(["One", "Two"]);
  });

  it("parses '1-C, 2-A' answer keys and combined language-tagged strings", () => {
    const left = ["[EN] Term 1 | [UR] اصطلاح 1", "[EN] Term 2 | [UR] اصطلاح 2"];
    const right = ["[EN] Definition 2 | [UR] تعریف 2", "[EN] Definition 1 | [UR] تعریف 1"];
    const aligned = alignMatchingColumns(left, right, "1-B, 2-A", "ur");
    expect(aligned.leftItems).toEqual(["اصطلاح 1", "اصطلاح 2"]);
    expect(aligned.rightItems).toEqual(["تعریف 1", "تعریف 2"]);
  });
});
