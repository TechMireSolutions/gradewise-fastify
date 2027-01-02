import type { LanguageModel } from "ai";
import { getConfigs } from "../modules/config/config-cache.js";
import { buildLanguageModel } from "./build-model.js";
import {
  AI_DEFAULT_MODELS,
  buildConfigKey,
  canSeePictures,
  normalizeProviderModel,
  PROVIDER_TYPES,
  type ProviderType,
  type PurposeType,
} from "./constants.js";
import { AI_TIMEOUTS_MS } from "./timeouts.js";
import { maskKey, splitKeyList } from "../utils/api-keys.js";
import { decryptSecret } from "../utils/crypto.js";

export interface ProviderInstance {
  id: string;
  type: ProviderType;
  model: LanguageModel;
  modelName: string;
  keySnippet: string;
}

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

function markCooldown(providerId: string, ms = 60_000): void {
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

// ─── Load providers from DB system_configs ────────────────────────────────────

/** A saved setting wins over the environment variable of the same name. */
function readSetting(
  configs: Record<string, string>,
  purpose: PurposeType,
  type: ProviderType,
  kind: "KEYS" | "MODEL"
): string | undefined {
  const name = buildConfigKey(purpose, type, kind);
  return configs[name] ?? process.env[name];
}

async function buildProviders(purpose: PurposeType): Promise<ProviderInstance[]> {
  const configs = await getConfigs();
  const instances: ProviderInstance[] = [];

  const addProvider = (type: ProviderType, key: string, index: number): void => {
    const modelName = normalizeProviderModel(
      type,
      readSetting(configs, purpose, type, "MODEL") ?? AI_DEFAULT_MODELS[type]
    );
    try {
      instances.push({
        id: `${purpose}-${type}-${index}`,
        type,
        model: buildLanguageModel(type, key, modelName),
        modelName,
        keySnippet: maskKey(key),
      });
    } catch (err) {
      console.warn(`[AI] Failed to init provider ${type} key ${index}:`, err);
    }
  };

  for (const type of PROVIDER_TYPES) {
    splitKeyList(readSetting(configs, purpose, type, "KEYS")).forEach((key, index) =>
      addProvider(type, decryptSecret(key), index)
    );
  }
  return instances;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function getTextProviders(): Promise<ProviderInstance[]> {
  return buildProviders("text");
}

/**
 * Dedicated grading tier. Falls back to the text pool when no grading-specific
 * keys are configured, so existing deployments keep working unchanged.
 */
export async function getGradingProviders(): Promise<ProviderInstance[]> {
  const grading = await buildProviders("grading");
  return grading.length > 0 ? grading : getTextProviders();
}

/** For looking at pictures of pages: the keys for PDFs, or else the text keys of providers that can see. */
async function getPictureProviders(): Promise<ProviderInstance[]> {
  const pdf = (await buildProviders("pdf")).filter(({ type }) => canSeePictures(type));
  return pdf.length > 0 ? pdf : (await getTextProviders()).filter(({ type }) => canSeePictures(type));
}

export const hasPictureProvider = async (): Promise<boolean> => (await getPictureProviders()).length > 0;

/** Only Gemini can listen and watch, through calls of its own. Without a PDF key its text key does it. */
export async function getGeminiAccess(): Promise<Array<{ apiKey: string; model: string }>> {
  const configs = await getConfigs();
  for (const purpose of ["pdf", "text"] as const) {
    const model = normalizeProviderModel("gemini", readSetting(configs, purpose, "gemini", "MODEL") || AI_DEFAULT_MODELS.gemini);
    const keys = splitKeyList(readSetting(configs, purpose, "gemini", "KEYS"));
    if (keys.length > 0) return keys.map((key) => ({ apiKey: decryptSecret(key), model }));
  }
  return [];
}

const POOLS: Record<PurposeType, () => Promise<ProviderInstance[]>> = {
  text: getTextProviders,
  grading: getGradingProviders,
  pdf: getPictureProviders,
};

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
  const providers = await POOLS[purpose]();
  if (providers.length === 0) {
    throw new Error("No AI providers configured. Add API keys in Admin → AI Keys.");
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
