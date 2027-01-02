import { z } from "zod";

export const PROVIDER_TYPES = [
  "gemini",
  "groq",
  "openai",
  "claude",
  "mistral",
  "deepseek",
] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];
export const PURPOSE_TYPES = ["text", "pdf", "grading"] as const;

export type PurposeType = (typeof PURPOSE_TYPES)[number];

const SEES_PICTURES: ReadonlySet<ProviderType> = new Set(["gemini", "openai", "claude", "mistral"]);

/** Whether the usual models of a provider can look at pictures. */
export const canSeePictures = (type: ProviderType): boolean => SEES_PICTURES.has(type);

export const ProviderEnum = z.enum(PROVIDER_TYPES);
export const PurposeEnum = z.enum(PURPOSE_TYPES);

export const AI_DEFAULT_MODELS: Record<ProviderType, string> = {
  gemini: "gemini-3.5-flash-lite",
  groq: "openai/gpt-oss-120b",
  openai: "gpt-4o-mini",
  claude: "claude-sonnet-4-6",
  mistral: "mistral-small-latest",
  deepseek: "deepseek-chat",
};

/**
 * Google retired gemini-2.5-flash for new API keys. Normalize the old default
 * at runtime so stored configs, saved BYOK rows, and cached clients do not keep
 * requesting a model the API now rejects.
 */
export function normalizeProviderModel(
  provider: ProviderType | string,
  model: string
): string {
  const trimmed = typeof model === "string" ? model.trim() : "";
  if (
    provider === "gemini" &&
    (trimmed === "gemini-2.5-flash" || trimmed === "models/gemini-2.5-flash")
  ) {
    return AI_DEFAULT_MODELS.gemini;
  }
  return model;
}

export function buildConfigKey(
  purpose: PurposeType | string,
  provider: ProviderType | string,
  kind: "KEYS" | "MODEL"
): string {
  return `${purpose.toUpperCase()}_${provider.toUpperCase()}_${kind}`;
}

export function detectProviderFromKey(key: string): ProviderType | null {
  if (key.startsWith("sk-ant-")) return "claude";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("AIza") || key.startsWith("AQ.")) return "gemini";
  if (key.startsWith("sk-proj-") || key.startsWith("sk-svcacct-")) return "openai";
  if (/^[0-9a-f]{32}$/i.test(key)) return "mistral";
  if (key.startsWith("sk-")) return "openai";
  return null;
}

const AI_SETTINGS = new Set(
  PURPOSE_TYPES.flatMap((purpose) =>
    PROVIDER_TYPES.flatMap((provider) => [buildConfigKey(purpose, provider, "KEYS"), buildConfigKey(purpose, provider, "MODEL")])
  )
);

/** Admins read and change only these through the general settings routes. The rest is the super admin's. */
export const isAiSetting = (key: string): boolean => AI_SETTINGS.has(key);
