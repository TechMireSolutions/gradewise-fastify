import { describe, expect, it } from "vitest";
import { assertHasSource, explainNothingToWriteFrom, hasSomethingToWriteFrom } from "./exam-sources.js";

const nothing = { assignments: [], passageTexts: [] };
const passage = (source: "pasted" | "excerpt" | "ai", instructions: string | null = null) => ({ source, instructions });

describe("hasSomethingToWriteFrom", () => {
  const bare = { prompt: " " };
  it("needs instructions, a block's instructions or a source", () => {
    expect(hasSomethingToWriteFrom(bare, [{}], nothing)).toBe(false);
    expect(hasSomethingToWriteFrom({ prompt: "Biology" }, [], nothing)).toBe(true);
    expect(hasSomethingToWriteFrom(bare, [{}, { instructions: "x" }], nothing)).toBe(true);
    expect(hasSomethingToWriteFrom(bare, [], { assignments: [{ pageNumber: 1, text: "x" }] })).toBe(true);
  });

  it("needs content for a passage that is taken from the links", () => {
    const about = [{ passage: 0 }];
    expect(hasSomethingToWriteFrom({ prompt: "Biology" }, about, { assignments: [], passageTexts: [[]] }, [passage("excerpt")])).toBe(false);
    expect(hasSomethingToWriteFrom(bare, about, { assignments: [], passageTexts: [["Some text."]] }, [passage("excerpt")])).toBe(true);
  });

  it("names the link and what is wrong with it", () => {
    const failedLinks = [{ url: "https://a.com/x", reason: "private" as const, message: "This link is private.", isTemporary: false }];
    expect(explainNothingToWriteFrom({ failedLinks }).message).toContain("https://a.com/x: This link is private.");
  });
});

describe("assertHasSource", () => {
  const save = (blocks: object[], passages: ReturnType<typeof passage>[], extra = {}) => () => assertHasSource({ blocks, passages, ...extra });

  it("asks for nothing more when every question is about a pasted passage", () => {
    expect(save([{ passage: 0 }], [passage("pasted")])).not.toThrow();
    expect(save([{}, { passage: 0 }], [passage("pasted")])).toThrow(/Provide AI instructions/);
  });

  it("names the passage that has nothing to come from", () => {
    const blocks = [{ passage: 0 }, { passage: 1 }];
    expect(save(blocks, [passage("pasted"), passage("excerpt")], { prompt: "Biology" })).toThrow(/Passage 2 is taken from your links/);
    expect(save(blocks, [passage("pasted"), passage("ai")])).toThrow(/Passage 2: tell the AI/);
    expect(save(blocks, [passage("excerpt"), passage("ai", "A letter")], { externalLinks: ["https://a.test"] })).not.toThrow();
  });
});
