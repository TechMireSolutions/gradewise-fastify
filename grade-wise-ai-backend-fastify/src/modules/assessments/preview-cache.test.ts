import { describe, it, expect, vi } from "vitest";
import { buildPreviewCacheKey, TtlPromiseCache } from "./preview-cache.js";

describe("TtlPromiseCache", () => {
  it("reuses a finished value until it expires", async () => {
    let now = 0;
    const cache = new TtlPromiseCache<string>({ ttlMs: 1000, maxEntries: 10, now: () => now });
    const create = vi.fn(async () => "paper");

    await cache.getOrCreate("a", create);
    now = 999;
    await cache.getOrCreate("a", create);
    expect(create).toHaveBeenCalledTimes(1);

    now = 1000;
    await cache.getOrCreate("a", create);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight run between concurrent requests", async () => {
    const cache = new TtlPromiseCache<number>({ ttlMs: 1000, maxEntries: 10 });
    let release: (value: number) => void = () => {};
    const create = vi.fn(() => new Promise<number>((resolve) => { release = resolve; }));

    const first = cache.getOrCreate("a", create);
    const second = cache.getOrCreate("a", create);
    release(7);
    expect(await first).toBe(7);
    expect(await second).toBe(7);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("does not keep failures", async () => {
    const cache = new TtlPromiseCache<string>({ ttlMs: 1000, maxEntries: 10 });
    await expect(cache.getOrCreate("a", async () => { throw new Error("AI down"); })).rejects.toThrow("AI down");
    await expect(cache.getOrCreate("a", async () => "ok")).resolves.toBe("ok");
  });

  it("does not keep a value that is not worth keeping", async () => {
    const cache = new TtlPromiseCache<string>({ ttlMs: 1000, maxEntries: 10 });
    const isComplete = (value: string) => value === "complete";
    await cache.getOrCreate("a", async () => "partial", isComplete);
    await expect(cache.getOrCreate("a", async () => "complete", isComplete)).resolves.toBe("complete");
    await expect(cache.getOrCreate("a", async () => "other", isComplete)).resolves.toBe("complete");
  });

  it("drops the oldest entry when full", async () => {
    const cache = new TtlPromiseCache<string>({ ttlMs: 1000, maxEntries: 2 });
    await cache.getOrCreate("a", async () => "a");
    await cache.getOrCreate("b", async () => "b");
    await cache.getOrCreate("c", async () => "c");
    expect(cache.size).toBe(2);
    const create = vi.fn(async () => "a2");
    await cache.getOrCreate("a", create);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe("buildPreviewCacheKey", () => {
  const blocks = [{ id: 1, questionType: "multiple_choice", questionCount: 5, numOptions: 4 }];
  const assessment = { id: 9, updatedAt: new Date("2026-12-01T00:00:00Z") };

  it("changes with language, edits and block settings", () => {
    const base = buildPreviewCacheKey(assessment, "en", blocks);
    expect(buildPreviewCacheKey(assessment, "EN", blocks)).toBe(base);
    expect(buildPreviewCacheKey(assessment, "ur", blocks)).not.toBe(base);
    expect(buildPreviewCacheKey({ ...assessment, updatedAt: new Date("2026-12-02T00:00:00Z") }, "en", blocks)).not.toBe(base);
    expect(buildPreviewCacheKey(assessment, "en", [{ ...blocks[0]!, questionCount: 6 }])).not.toBe(base);
  });
});
