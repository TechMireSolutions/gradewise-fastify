import { afterEach, describe, expect, it, vi } from "vitest";
import { shuffledOutOfOrder } from "./shuffle.js";

describe("shuffledOutOfOrder", () => {
  afterEach(() => vi.restoreAllMocks());

  it("changes the order even when the shuffle would leave it as it was", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    expect(shuffledOutOfOrder(["a", "b"])).toEqual(["b", "a"]);
    expect(shuffledOutOfOrder(["a", "b", "c"])).toEqual(["b", "c", "a"]);
  });

  it("keeps every item and leaves the input alone", () => {
    const items = ["a", "b", "c", "d"];
    for (let i = 0; i < 50; i++) {
      const result = shuffledOutOfOrder(items);
      expect(result).not.toEqual(items);
      expect([...result].sort()).toEqual(items);
    }
    expect(items).toEqual(["a", "b", "c", "d"]);
  });

  it("copes with lists that cannot change order", () => {
    expect(shuffledOutOfOrder([])).toEqual([]);
    expect(shuffledOutOfOrder(["a"])).toEqual(["a"]);
  });
});
