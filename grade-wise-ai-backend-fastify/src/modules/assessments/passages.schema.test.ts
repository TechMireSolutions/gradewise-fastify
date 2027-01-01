import { describe, expect, it } from "vitest";
import { CreateAssessmentSchema, UpdateAssessmentSchema } from "./assessments.schema.js";
import { MAX_BLOCKS } from "./passages.schema.js";
import { toPassageRows } from "./passages.service.js";

const block = (passage?: number) => ({ questionType: "short_answer", questionCount: 1, durationPerQuestion: 60, positiveMarks: 1, negativeMarks: 0, passage });
const pasted = { source: "pasted", text: "The river rises in the mountains." };
const messages = (places: Array<number | undefined>, passages: object[]) => {
  const parsed = CreateAssessmentSchema.safeParse({ title: "Rivers", prompt: "", questionBlocks: places.map(block), passages });
  return parsed.success ? [] : parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`);
};

describe("passages of an assessment", () => {
  it("may follow the other blocks, each with blocks of its own", () => {
    expect(messages([undefined, 0, 0, 1], [pasted, pasted])).toEqual([]);
    expect(messages([undefined], [])).toEqual([]);
  });

  it.each([
    [[0], [], /passage that does not exist/],
    [[0, undefined], [pasted], /must stand together/],
    [[0, 1, 0], [pasted, pasted], /must stand together/],
    [[0], [pasted, pasted], /passages.1: Add questions/],
    [[0], [{ source: "pasted", text: " " }], /passages.0.text/],
    [[0], [{ source: "ai" }], /how many words/],
    [[0], [{ source: "excerpt", length: 200, pageFrom: 9, pageTo: 3 }], /first page/],
  ])("refuses blocks %j with %j", (places, passages, message) => {
    expect(messages(places, passages).join("\n")).toMatch(message);
  });

  it("limits the number of blocks, and wants both lists together", () => {
    expect(messages(Array(MAX_BLOCKS + 1).fill(undefined), []).join()).toMatch(/at most 20 question blocks/);
    expect(UpdateAssessmentSchema.safeParse({ passages: [pasted] }).success).toBe(false);
  });

  it("keeps only what belongs to the source", () => {
    const all = { title: "River", text: "Old text", instructions: "A story", pageFrom: 2, pageTo: 4, length: 200 };
    expect(toPassageRows([{ ...all, source: "pasted" }, { ...all, source: "excerpt" }, { ...all, source: "ai" }], 7)).toMatchObject([
      { position: 0, text: "Old text", instructions: null, pageFrom: null, length: null },
      { position: 1, text: null, instructions: null, pageFrom: 2, pageTo: 4, length: 200 },
      { position: 2, text: null, instructions: "A story", pageFrom: 2, length: 200 },
    ]);
  });
});
