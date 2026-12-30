import type { LanguageModel } from "ai";
import { db, systemConfigs } from "../db/index.js";
import { buildLanguageModel } from "./build-model.js";
import {
  AI_DEFAULT_MODELS,
  buildConfigKey,
  detectProviderFromKey,
  normalizeProviderModel,
  PROVIDER_TYPES,
  type ProviderType,
  type PurposeType,
} from "./constants.js";
import { AI_TIMEOUTS_MS } from "./timeouts.js";
import { decryptCommaSeparatedKeys, decryptSecret } from "../utils/crypto.js";

export type { ProviderType, PurposeType } from "./constants.js";

export interface ProviderInstance {
  id: string;
  type: ProviderType;
  model: LanguageModel;
  modelName: string;
  keySnippet: string;
}

// ─── Default models per provider ─────────────────────────────────────────────

const DEFAULT_MODELS = AI_DEFAULT_MODELS;

// ─── Rotation & cooldown state ────────────────────────────────────────────────

const rotationIndex: Record<PurposeType, number> = { text: 0, pdf: 0, grading: 0 };
const cooldownMap = new Map<string, number>();

function isOnCooldown(id: string): boolean {
  const until = cooldownMap.get(id);
  if (!until) return false;
  if (Date.now() >= until) {
    cooldownMap.delete(id);
    return false;
  }
  return true;
}

export function markCooldown(providerId: string, ms = 60_000): void {
  cooldownMap.set(providerId, Date.now() + ms);
  console.warn(`[AI] Provider ${providerId} on cooldown for ${ms / 1000}s`);
}

function pickNext(providers: ProviderInstance[], purpose: PurposeType): ProviderInstance | null {
  const available = providers.filter((p) => !isOnCooldown(p.id));
  if (available.length === 0) return null;
  const idx = rotationIndex[purpose] % available.length;
  rotationIndex[purpose] = (idx + 1) % available.length;
  return available[idx] ?? null;
}

// ─── Build a LanguageModel instance for a provider + key + model ──────────────

function buildModel(type: ProviderType, key: string, modelName: string): LanguageModel {
  return buildLanguageModel(type, key, modelName);
}

// ─── Load providers from DB system_configs ────────────────────────────────────

let configCache: Record<string, string> | null = null;
let cacheExpiry = 0;

async function getConfigs(): Promise<Record<string, string>> {
  if (configCache && Date.now() < cacheExpiry) return configCache;

  const rows = await db.select().from(systemConfigs);
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.configKey && row.configValue) {
      map[row.configKey] = row.configValue;
    }
  }
  configCache = map;
  cacheExpiry = Date.now() + 60_000; // cache for 1 minute
  return map;
}

export function invalidateConfigCache(): void {
  configCache = null;
  cacheExpiry = 0;
}

const SUPPORTED_PROVIDERS = PROVIDER_TYPES;

async function buildProviders(purpose: PurposeType): Promise<ProviderInstance[]> {
  const configs = await getConfigs();
  const purposeKey = purpose.toUpperCase();
  const instances: ProviderInstance[] = [];

  for (const providerType of SUPPORTED_PROVIDERS) {
    const keysRaw = decryptCommaSeparatedKeys(
      configs[buildConfigKey(purpose, providerType, "KEYS")] ??
      process.env[buildConfigKey(purpose, providerType, "KEYS")] ??
      ""
    );

    const modelName = normalizeProviderModel(
      providerType,
      configs[buildConfigKey(purpose, providerType, "MODEL")] ??
        process.env[buildConfigKey(purpose, providerType, "MODEL")] ??
        DEFAULT_MODELS[providerType]
    );

    const keys = keysRaw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);

    for (let i = 0; i < keys.length; i++) {
      const key = decryptSecret(keys[i]!);
      try {
        instances.push({
          id: `${purpose}-${providerType}-${i}`,
          type: providerType,
          model: buildModel(providerType, key, modelName),
          modelName,
          keySnippet: `${key.substring(0, 6)}••••${key.substring(key.length - 4)}`,
        });
      } catch (err) {
        console.warn(`[AI] Failed to init provider ${providerType} key ${i}:`, err);
      }
    }
  }

  // Legacy fallback: only used when no per-provider keys are configured.
  // Route each key strictly to its detected provider instead of leaking across all providers.
  if (instances.length === 0) {
    const legacyRaw = configs[`${purposeKey}_AI_KEYS`];
    if (legacyRaw) {
      const legacyKeys = decryptCommaSeparatedKeys(legacyRaw)
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      const countByProvider = new Map<ProviderType, number>();

      for (const rawKey of legacyKeys) {
        const key = decryptSecret(rawKey);
        const detected = detectProviderFromKey(key);
        if (!detected) {
          console.warn(`[AI] Skipping unrecognized legacy ${purposeKey}_AI_KEYS entry`);
          continue;
        }
        const modelName = normalizeProviderModel(
          detected,
          configs[buildConfigKey(purpose, detected, "MODEL")] ??
            process.env[buildConfigKey(purpose, detected, "MODEL")] ??
            DEFAULT_MODELS[detected]
        );
        const idx = countByProvider.get(detected) ?? 0;
        countByProvider.set(detected, idx + 1);
        try {
          instances.push({
            id: `${purpose}-${detected}-${idx}`,
            type: detected,
            model: buildModel(detected, key, modelName),
            modelName,
            keySnippet: `${key.substring(0, 6)}••••${key.substring(key.length - 4)}`,
          });
        } catch (err) {
          console.warn(`[AI] Failed to init legacy provider ${detected} key ${idx}:`, err);
        }
      }
    }
  }

  return instances;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function getTextProviders(): Promise<ProviderInstance[]> {
  return buildProviders("text");
}

export async function getPdfProviders(): Promise<ProviderInstance[]> {
  return buildProviders("pdf");
}

/**
 * Dedicated grading tier. Falls back to the text pool when no grading-specific
 * keys are configured, so existing deployments keep working unchanged.
 */
export async function getGradingProviders(): Promise<ProviderInstance[]> {
  const grading = await buildProviders("grading");
  return grading.length > 0 ? grading : getTextProviders();
}

export async function pickTextProvider(): Promise<ProviderInstance | null> {
  const providers = await getTextProviders();
  return pickNext(providers, "text");
}

export async function pickPdfProvider(): Promise<ProviderInstance | null> {
  const providers = await getPdfProviders();
  // Fall back to text providers if no dedicated PDF providers configured
  if (providers.length === 0) {
    const textProviders = await getTextProviders();
    return pickNext(textProviders, "pdf");
  }
  return pickNext(providers, "pdf");
}

/** Reads the HTTP status, looking inside the AI SDK's retry wrapper. */
function errorStatus(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const e = err as Record<string, unknown>;
  const status = e["statusCode"] ?? e["status"];
  if (typeof status === "number") return status;
  return errorStatus(e["lastError"]) ?? errorStatus(e["cause"]);
}

const KEY_PROBLEM_STATUSES = new Set([401, 402, 403, 429, 503, 529]);

/**
 * How long other requests should avoid a key after this error. Limits and
 * rejected keys affect everyone. A request the provider refused (other 4xx)
 * says nothing about the key. Outages and timeouts pause it only when another
 * key can take over, so one slow request cannot stop all AI work.
 */
function cooldownFor(err: unknown, hasOtherKeys: boolean): number {
  const status = errorStatus(err);
  if (status !== null && KEY_PROBLEM_STATUSES.has(status)) return 60_000;
  if (status !== null && status >= 400 && status < 500 && status !== 408) return 0;
  return hasOtherKeys ? 15_000 : 0;
}

export async function callWithRotation<T>(
  purpose: PurposeType,
  fn: (provider: ProviderInstance) => Promise<T>,
  maxAttempts = 4
): Promise<T> {
  const providers =
    purpose === "text"
      ? await getTextProviders()
      : purpose === "grading"
        ? await getGradingProviders()
        : await getPdfProviders();
  if (providers.length === 0) {
    throw new Error("No AI providers configured. Add API keys in Super Admin → API Config.");
  }

  const startedAt = Date.now();
  const tried = new Set<string>();
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const provider = pickNext(providers.filter((p) => !tried.has(p.id)), purpose);
    if (!provider) {
      // Report what went wrong in this request rather than the pause it caused.
      throw lastError ?? new Error("All AI providers are on cooldown. Please wait and try again.");
    }
    try {
      return await fn(provider);
    } catch (error) {
      console.error(`[AI Rotation Error] Provider ${provider.type}/${provider.modelName} failed:`, error);
      lastError = error;
      tried.add(provider.id);
      const cooldown = cooldownFor(error, providers.length > 1);
      if (cooldown > 0) markCooldown(provider.id, cooldown);
      if (Date.now() - startedAt >= AI_TIMEOUTS_MS[purpose].giveUpAfter) break;
    }
  }
  throw lastError ?? new Error("AI generation failed after max attempts");
}
