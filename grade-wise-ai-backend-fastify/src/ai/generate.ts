import { generateText, type LanguageModelUsage } from "ai";
import { callWithRotation, type ProviderInstance } from "./providers.js";
import { buildLowReasoningOptions } from "./reasoning.js";
import { buildLanguageModel } from "./build-model.js";
import { normalizeProviderModel, type ProviderType, type PurposeType } from "./constants.js";
import { AI_TIMEOUTS_MS } from "./timeouts.js";
import { isProduction } from "../config/env.js";
import { LANGUAGE_NAMES } from "../constants/languages.js";
import { redactApiKey } from "../utils/api-keys.js";
import { errorMessage } from "../utils/errors.js";

/**
 * Optional per-request provider credentials supplied by a student (BYOK).
 * Kept in memory only: never persisted, logged, or returned to the client.
 */
export interface EphemeralProviderConfig {
  provider: ProviderType;
  apiKey: string;
  model: string;
  /** Told how each call ended: with the provider's own error, or null when it worked. */
  onResult?: (error: unknown) => void;
}

interface GenerateOptions {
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
  if (!isProduction() || process.env["LOG_AI_USAGE"] === "true") {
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

type ModelTarget = Pick<ProviderInstance, "type" | "model" | "modelName">;

/** Runs one AI call with the time limit for its purpose and logs the tokens it used. */
async function runModel(
  target: ModelTarget,
  prompt: string,
  options: Required<Pick<GenerateOptions, "maxOutputTokens" | "temperature" | "reasoning">> &
    Pick<GenerateOptions, "system">,
  purpose: PurposeType,
  logLabel: string
): Promise<string> {
  const { reasoning, ...settings } = options;
  const { text, usage } = await generateText({
    model: target.model,
    prompt,
    ...settings,
    abortSignal: AbortSignal.timeout(AI_TIMEOUTS_MS[purpose].call),
    providerOptions:
      reasoning === "low" ? buildLowReasoningOptions(target.type, target.modelName) : undefined,
  });
  logAiUsage(formatUsageLog(logLabel, target, usage));
  return text;
}

export async function generateContent(
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  const {
    maxOutputTokens = 4096,
    temperature = 0.7,
    system,
    reasoning = "low",
    purpose = "text",
    ephemeralProvider,
  } = options;
  const settings = { maxOutputTokens, temperature, system, reasoning };

  if (ephemeralProvider) {
    return generateWithEphemeralProvider(ephemeralProvider, (target) =>
      runModel(target, prompt, settings, purpose, "grading")
    );
  }
  return callWithRotation(purpose, (provider) =>
    runModel(provider, prompt, settings, purpose, "text")
  );
}

/**
 * Calls a user-supplied provider directly. This path never touches the
 * configured provider rotation or logs the API key. Provider errors are
 * rethrown with the key redacted.
 */
async function generateWithEphemeralProvider(
  { provider, apiKey, model, onResult }: EphemeralProviderConfig,
  run: (target: ModelTarget) => Promise<string>
): Promise<string> {
  const modelName = normalizeProviderModel(provider, model);
  try {
    const text = await run({
      type: provider,
      modelName,
      model: buildLanguageModel(provider, apiKey, modelName),
    });
    onResult?.(null);
    return text;
  } catch (err) {
    onResult?.(err);
    const message = errorMessage(err, "Unknown provider error");
    throw new Error(`Ephemeral AI provider failed: ${redactApiKey(message, apiKey)}`);
  }
}

export const mapLanguageCode = (lang: string): string => {
  const names: Record<string, string> = {
    all: "All 4 Languages (Combined)",
    ...LANGUAGE_NAMES,
  };
  return names[lang] ?? LANGUAGE_NAMES.en;
};
