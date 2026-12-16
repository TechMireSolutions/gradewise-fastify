import { generateText, type LanguageModelUsage } from "ai";
import { callWithRotation, type ProviderInstance } from "./providers.js";
import { buildLowReasoningOptions } from "./reasoning.js";

export interface GenerateOptions {
  maxOutputTokens?: number;
  temperature?: number;
  system?: string;
  /**
   * "low" (default) keeps billed thinking tokens down on models that think by
   * default; "default" leaves the model's own setting.
   */
  reasoning?: "low" | "default";
}

/** One log line per AI call so real token spend can be checked in the logs. */
export function formatUsageLog(
  purpose: string,
  provider: Pick<ProviderInstance, "type" | "modelName">,
  usage: LanguageModelUsage | undefined
): string {
  const n = (value: number | undefined): string => (typeof value === "number" ? String(value) : "?");
  return (
    `[AI] ${purpose} via ${provider.type}/${provider.modelName}` +
    ` tokens in=${n(usage?.inputTokens)} out=${n(usage?.outputTokens)}` +
    ` reasoning=${n(usage?.outputTokenDetails?.reasoningTokens)}` +
    ` cached=${n(usage?.inputTokenDetails?.cacheReadTokens)}`
  );
}

export async function generateContent(
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  const { maxOutputTokens = 4096, temperature = 0.7, system, reasoning = "low" } = options;

  const result = await callWithRotation(
    "text",
    async (provider: ProviderInstance) => {
      const { text, usage } = await generateText({
        model: provider.model,
        prompt,
        system,
        maxOutputTokens,
        temperature,
        providerOptions:
          reasoning === "low" ? buildLowReasoningOptions(provider.type, provider.modelName) : undefined,
      });
      console.log(formatUsageLog("text", provider, usage));
      return text;
    }
  );

  return result;
}

export async function generatePdfContent(
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  const { maxOutputTokens = 8192, temperature = 0.3, system } = options;

  const result = await callWithRotation(
    "pdf",
    async (provider: ProviderInstance) => {
      const { text, usage } = await generateText({
        model: provider.model,
        prompt,
        system,
        maxOutputTokens,
        temperature,
      });
      console.log(formatUsageLog("pdf", provider, usage));
      return text;
    }
  );

  return result;
}

export const mapLanguageCode = (lang: string): string => {
  const map: Record<string, string> = {
    all: "All 4 Languages (Combined)",
    en: "English",
    ur: "Urdu",
    ar: "Arabic",
    fa: "Persian",
  };
  return map[lang] ?? "English";
};
