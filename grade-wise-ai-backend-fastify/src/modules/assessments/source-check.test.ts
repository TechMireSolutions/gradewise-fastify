import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.ask }));
vi.mock("../../lib/redis.js", () => ({ getRedis: () => null }));

import type { SourcePart } from "../../db/schema.js";
import { checkParts, readCheckReply } from "./source-check.js";

const part = (id: number, text: string, dropped?: SourcePart["dropped"]): SourcePart => ({ id, page: 0, text, ...(dropped && { dropped }) });
const lesson = "Photosynthesis turns light into chemical energy. ".repeat(5);

beforeEach(() => {
  mocks.ask.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("readCheckReply", () => {
  const ids = new Set([1, 2, 3, 4, 5]);
  it("reads numbers, rows and decorations", () => {
    expect([...(readCheckReply("- [1] menu\n**3-5**: references\n9 advert", ids) ?? [])]).toEqual([
      [1, "menu"], [3, "references"], [4, "references"], [5, "references"],
    ]);
    expect(readCheckReply("NONE", ids)?.size).toBe(0);
  });

  it("takes nothing from talk or unknown reasons", () => {
    expect(readCheckReply("I think that the text is fine.", ids)).toBeNull();
    expect(readCheckReply("2 boring", ids)).toBeNull();
    expect(readCheckReply("1-999999999 menu", ids)?.size).toBe(5);
  });
});

describe("checkParts", () => {
  it("marks parts and never changes a word of them", async () => {
    mocks.ask.mockResolvedValue("0 menu\n2 menu");
    const parts = [part(0, "Courses Tutorials"), part(1, lesson), part(2, "Copyright", "rules")];
    expect(await checkParts("Site", parts)).toEqual({ parts: [{ ...parts[0], dropped: "menu" }, parts[1], parts[2]] });
    const [prompt] = mocks.ask.mock.calls[0] ?? [];
    expect(prompt).toContain("[0] Courses");
    // What the rules removed is not paid for.
    expect(prompt).not.toContain("Copyright");
  });

  it("leaves out nothing when nearly everything would go", async () => {
    mocks.ask.mockResolvedValue("0-1 not_lesson");
    const parts = [part(0, `${lesson} a`), part(1, lesson)];
    expect(await checkParts("Strange", parts)).toEqual({ parts, isDoubtful: true });
  });

  it("goes on without an answer, and asks once for the same text", async () => {
    const parts = [part(0, `${lesson} b`), part(1, lesson)];
    mocks.ask.mockRejectedValueOnce(new Error("busy"));
    expect(await checkParts("Down", parts)).toEqual({ parts });
    mocks.ask.mockResolvedValue("NONE");
    await checkParts("Other", parts);
    await checkParts("Other", parts);
    expect(mocks.ask).toHaveBeenCalledTimes(2);
  });

  it("does not ask about a source with a single part", async () => {
    await checkParts("Note", [part(0, lesson)]);
    expect(mocks.ask).not.toHaveBeenCalled();
  });
});
