import { describe, it, expect } from "vitest";
import { buildLowReasoningOptions } from "./reasoning.js";

describe("buildLowReasoningOptions", () => {
  it("turns thinking off for Gemini 2.5 Flash models", () => {
    expect(buildLowReasoningOptions("gemini", "gemini-2.5-flash")).toEqual({
      google: { thinkingConfig: { thinkingBudget: 0 } },
    });
    expect(buildLowReasoningOptions("gemini", "gemini-2.5-flash-lite")).toEqual({
      google: { thinkingConfig: { thinkingBudget: 0 } },
    });
  });

  it("uses the smallest allowed budget for Gemini 2.5 Pro", () => {
    expect(buildLowReasoningOptions("gemini", "gemini-2.5-pro")).toEqual({
      google: { thinkingConfig: { thinkingBudget: 128 } },
    });
  });

  it("uses a low thinking level for Gemini 3 models", () => {
    expect(buildLowReasoningOptions("gemini", "gemini-3-flash-preview")).toEqual({
      google: { thinkingConfig: { thinkingLevel: "low" } },
    });
  });

  it("leaves older Gemini models alone", () => {
    expect(buildLowReasoningOptions("gemini", "gemini-2.0-flash")).toBeUndefined();
  });

  it("sets low reasoning effort for gpt-oss on Groq only", () => {
    expect(buildLowReasoningOptions("groq", "openai/gpt-oss-120b")).toEqual({
      groq: { reasoningEffort: "low" },
    });
    expect(buildLowReasoningOptions("groq", "llama-3.3-70b-versatile")).toBeUndefined();
  });

  it("sets low reasoning effort for OpenAI reasoning models only", () => {
    expect(buildLowReasoningOptions("openai", "o4-mini")).toEqual({ openai: { reasoningEffort: "low" } });
    expect(buildLowReasoningOptions("openai", "gpt-5-mini")).toEqual({ openai: { reasoningEffort: "low" } });
    expect(buildLowReasoningOptions("openai", "gpt-4o-mini")).toBeUndefined();
  });

  it("sends nothing for providers that do not think by default", () => {
    expect(buildLowReasoningOptions("claude", "claude-sonnet-4-6")).toBeUndefined();
    expect(buildLowReasoningOptions("deepseek", "deepseek-chat")).toBeUndefined();
    expect(buildLowReasoningOptions("mistral", "mistral-small-latest")).toBeUndefined();
  });
});
