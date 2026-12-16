import type { generateText } from "ai";
import type { ProviderType } from "./constants.js";

export type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

/**
 * Provider options that keep "thinking" (reasoning) tokens low for simple,
 * well-specified tasks such as writing one exam question. Thinking tokens are
 * billed as output tokens, and several default models think by default.
 *
 * Only models known to accept the setting get one; every other model gets
 * `undefined` so a request never fails on an unsupported parameter.
 */
export function buildLowReasoningOptions(
  type: ProviderType,
  modelName: string
): ProviderOptions | undefined {
  const model = modelName.toLowerCase();

  switch (type) {
    case "gemini": {
      // Gemini 3+: thinking is set by level.
      if (/^gemini-[3-9]/.test(model)) {
        return { google: { thinkingConfig: { thinkingLevel: "low" } } };
      }
      if (model.startsWith("gemini-2.5")) {
        // 2.5 Pro cannot turn thinking off; 128 is its smallest budget.
        const thinkingBudget = model.includes("pro") ? 128 : 0;
        return { google: { thinkingConfig: { thinkingBudget } } };
      }
      return undefined;
    }
    case "groq":
      // gpt-oss models on Groq reason at "medium" unless told otherwise.
      return model.includes("gpt-oss") ? { groq: { reasoningEffort: "low" } } : undefined;
    case "openai":
      // o-series and GPT-5 family are reasoning models; "low" works on all of them.
      return /^(o\d|gpt-5)/.test(model) ? { openai: { reasoningEffort: "low" } } : undefined;
    default:
      // Claude and DeepSeek chat do not think unless asked; Mistral chat models do not think.
      return undefined;
  }
}
