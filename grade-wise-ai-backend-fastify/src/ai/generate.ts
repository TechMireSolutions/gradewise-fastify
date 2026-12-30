import { generateText, type LanguageModelUsage } from "ai";
import { callWithRotation, type ProviderInstance } from "./providers.js";
import { buildLowReasoningOptions } from "./reasoning.js";
import { buildLanguageModel } from "./build-model.js";
import { normalizeProviderModel, type ProviderType } from "./constants.js";
import { AI_TIMEOUTS_MS } from "./timeouts.js";

/**
 * Optional per-request provider credentials supplied by a student (BYOK).
 * Kept in memory only: never persisted, logged, or returned to the client.
 */
export interface EphemeralProviderConfig {
  provider: ProviderType;
  apiKey: string;
  model: string;
}

export interface GenerateOptions {
  maxOutputTokens?: number;
  temperature?: number;
  system?: string;
  /**
   * "low" (default) keeps billed thinking tokens down on models that think by
   * default; "default" leaves the model's own setting.
   */
  reasoning?: "low" | "default";
  /**
   * Use a one-off provider/model/key for this call instead of the configured
   * rotation. Used for student-supplied ephemeral grading credentials.
   */
  ephemeralProvider?: EphemeralProviderConfig;
  /**
   * Provider pool to use for the normal rotation path. Defaults to "text".
   * Grading can target its own cheaper tier with "grading".
   */
  purpose?: "text" | "grading";
}

/** One log line per AI call so real token spend can be checked in the logs. */
function logAiUsage(line: string): void {
  if (process.env["NODE_ENV"] !== "production" || process.env["LOG_AI_USAGE"] === "true") {
    process.stdout.write(`${line}\n`);
  }
}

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
  if (options.ephemeralProvider) {
    return generateWithEphemeralProvider(prompt, options);
  }

  const {
    maxOutputTokens = 4096,
    temperature = 0.7,
    system,
    reasoning = "low",
    purpose = "text",
  } = options;

  const result = await callWithRotation(
    purpose,
    async (provider: ProviderInstance) => {
      const { text, usage } = await generateText({
        model: provider.model,
        prompt,
        system,
        maxOutputTokens,
        temperature,
        abortSignal: AbortSignal.timeout(AI_TIMEOUTS_MS[purpose].call),
        providerOptions:
          reasoning === "low" ? buildLowReasoningOptions(provider.type, provider.modelName) : undefined,
      });
      logAiUsage(formatUsageLog("text", provider, usage));
      return text;
    }
  );

  return result;
}

/** Removes an ephemeral API key (raw or URL-encoded) from a message before logging. */
export function redactEphemeralKey(message: string, apiKey: string): string {
  if (!apiKey) return message;
  return message
    .split(apiKey).join("[redacted]")
    .split(encodeURIComponent(apiKey)).join("[redacted]");
}

/**
 * Calls a student-supplied provider directly. This path never touches the
 * configured provider rotation or logs the API key. Provider errors are
 * rethrown with the key redacted.
 */
async function generateWithEphemeralProvider(
  prompt: string,
  options: GenerateOptions
): Promise<string> {
  const ephemeral = options.ephemeralProvider;
  if (!ephemeral) throw new Error("Ephemeral provider is required");
  const {
    maxOutputTokens = 4096,
    temperature = 0.7,
    system,
    reasoning = "low",
    purpose = "text",
  } = options;
  const { provider, apiKey } = ephemeral;
  const model = normalizeProviderModel(provider, ephemeral.model);

  try {
    const { text, usage } = await generateText({
      model: buildLanguageModel(provider, apiKey, model),
      prompt,
      system,
      maxOutputTokens,
      temperature,
      abortSignal: AbortSignal.timeout(AI_TIMEOUTS_MS[purpose].call),
      providerOptions:
        reasoning === "low" ? buildLowReasoningOptions(provider, model) : undefined,
    });
    logAiUsage(formatUsageLog("grading", { type: provider, modelName: model }, usage));
    return text;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown provider error";
    throw new Error(`Ephemeral AI provider failed: ${redactEphemeralKey(message, apiKey)}`);
  }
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
        abortSignal: AbortSignal.timeout(AI_TIMEOUTS_MS.pdf.call),
      });
      logAiUsage(formatUsageLog("pdf", provider, usage));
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
