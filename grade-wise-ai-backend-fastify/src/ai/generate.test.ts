import { describe, it, expect } from "vitest";
import { formatUsageLog, mapLanguageCode } from "./generate.js";

describe("AI Generation Language Mapping", () => {
  describe("mapLanguageCode", () => {
    it("maps en to English", () => {
      expect(mapLanguageCode("en")).toBe("English");
    });

    it("maps ur to Urdu", () => {
      expect(mapLanguageCode("ur")).toBe("Urdu");
    });

    it("maps ar to Arabic", () => {
      expect(mapLanguageCode("ar")).toBe("Arabic");
    });

    it("maps fa to Persian", () => {
      expect(mapLanguageCode("fa")).toBe("Persian");
    });

    it("maps all to All 4 Languages (Combined)", () => {
      expect(mapLanguageCode("all")).toBe("All 4 Languages (Combined)");
    });

    it("falls back to English for unknown or invalid language code", () => {
      expect(mapLanguageCode("es")).toBe("English");
      expect(mapLanguageCode("unknown")).toBe("English");
      expect(mapLanguageCode("")).toBe("English");
    });
  });
});

describe("formatUsageLog", () => {
  it("reports input, output, reasoning and cached tokens", () => {
    const line = formatUsageLog("text", { type: "gemini", modelName: "gemini-2.5-flash" }, {
      inputTokens: 1800,
      inputTokenDetails: { noCacheTokens: 1800, cacheReadTokens: 0, cacheWriteTokens: undefined },
      outputTokens: 220,
      outputTokenDetails: { textTokens: 220, reasoningTokens: 0 },
      totalTokens: 2020,
    });
    expect(line).toBe("[AI] text via gemini/gemini-2.5-flash tokens in=1800 out=220 reasoning=0 cached=0");
  });

  it("prints ? when the provider does not report usage", () => {
    const line = formatUsageLog("pdf", { type: "groq", modelName: "openai/gpt-oss-120b" }, undefined);
    expect(line).toBe("[AI] pdf via groq/openai/gpt-oss-120b tokens in=? out=? reasoning=? cached=?");
  });
});
