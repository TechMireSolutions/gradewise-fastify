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

it("sends pictures after the question about them", async () => {
  generateText.mockReset().mockResolvedValue({ text: "ok", usage: undefined });
  const pictures = [Buffer.from("\x89PNG\r\n", "latin1"), Buffer.from("\xff\xd8\xff", "latin1")];
  await generateContent("Copy the text.", { purpose: "pdf", pictures });
  const [options] = generateText.mock.calls[0] ?? [];
  expect(options).not.toHaveProperty("prompt");
  expect(options.messages).toEqual([
    {
      role: "user",
      content: [{ type: "text", text: "Copy the text." }, ...pictures.map((data, i) => ({ type: "file", data, mediaType: ["image/png", "image/jpeg"][i] }))],
    },
  ]);
});
