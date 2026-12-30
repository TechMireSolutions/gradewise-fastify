import { describe, expect, it, vi } from "vitest";

const generateText = vi.hoisted(() => vi.fn());
vi.mock("ai", () => ({ generateText }));
vi.mock("./providers.js", () => ({
  callWithRotation: (_purpose: string, fn: (provider: unknown) => unknown) =>
    fn({ type: "openai", modelName: "gpt-4o-mini", model: {} }),
}));

import { generateContent } from "./generate.js";

describe("AI call timeouts", () => {
  it("puts a time limit on every kind of call", async () => {
    generateText.mockResolvedValue({ text: "ok", usage: undefined });
    await generateContent("p");
    await generateContent("p", { purpose: "grading" });
    await generateContent("p", {
      ephemeralProvider: { provider: "openai", apiKey: "k", model: "gpt-4o-mini" },
    });
    expect(generateText).toHaveBeenCalledTimes(3);
    for (const [options] of generateText.mock.calls) {
      expect(options.abortSignal).toBeInstanceOf(AbortSignal);
    }
  });
});
