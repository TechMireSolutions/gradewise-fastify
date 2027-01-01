import { AI_KEY_TEST_TIMEOUT_MS } from "../../ai/timeouts.js";
import { db, systemConfigs } from "../../db/index.js";
import { eq } from "drizzle-orm";
import { invalidateConfigCache } from "../../ai/providers.js";
import { buildLanguageModel } from "../../ai/build-model.js";
import {
  isEncryptedSecret,
  encryptSecret,
  isEncryptionConfigured,
  decryptSecret,
} from "../../utils/crypto.js";
import {
  PROVIDER_TYPES,
  PURPOSE_TYPES,
  buildConfigKey,
  AI_DEFAULT_MODELS,
  type ProviderType,
  type PurposeType,
  normalizeProviderModel,
} from "../../ai/constants.js";
import { splitKeyList, maskKey } from "../../utils/api-keys.js";
import { errorMessage, AppError } from "../../utils/errors.js";
import { getRawConfigValue, saveConfigs } from "./config-store.js";
import { isMailSetting } from "./mail-account.js";

export { getProviderModels } from "./provider-models.service.js";

function isKeyListConfig(configKey: string): boolean {
  return configKey.endsWith("_KEYS");
}

/** Encrypts every key in a comma-separated list, leaving already-encrypted ones as they are. */
export function encryptKeyList(raw: string): string {
  return splitKeyList(raw)
    .map((k) => (isEncryptedSecret(k) ? k : encryptSecret(k)))
    .join(",");
}

/**
 * Encrypts any AI keys still stored in plain text (saved before ENCRYPTION_KEY
 * was set). Safe to run on every boot; returns the number of rows changed.
 */
export async function encryptStoredPlaintextKeys(): Promise<number> {
  if (!isEncryptionConfigured()) return 0;

  const rows = await db.select().from(systemConfigs);
  let changed = 0;
  for (const row of rows) {
    if (!isKeyListConfig(row.configKey) || !row.configValue) continue;
    const parts = splitKeyList(row.configValue);
    if (parts.every(isEncryptedSecret)) continue;

    await db
      .update(systemConfigs)
      .set({ configValue: encryptKeyList(row.configValue), updatedAt: new Date() })
      .where(eq(systemConfigs.id, row.id));
    changed++;
  }

  if (changed > 0) invalidateConfigCache();
  return changed;
}

export async function getAllConfigs(): Promise<Array<{ key: string; value: string | null }>> {
  const rows = await db.select().from(systemConfigs).orderBy(systemConfigs.configKey);
  return rows.filter((r) => !isMailSetting(r.configKey)).map((r) => ({
    key: r.configKey,
    value: r.configValue?.includes("Keys") || r.configKey.endsWith("_KEYS")
      ? r.configValue
        ?.split(",")
        .map((k) => maskKey(decryptSecret(k.trim())))
        .join(", ") ?? null
      : r.configValue,
  }));
}

export async function getAiKeysSummary() {
  const rows = await db.select().from(systemConfigs);
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r.configKey && r.configValue) map[r.configKey] = r.configValue;
  }

  return PROVIDER_TYPES.map((provider) => ({
    provider,
    purposes: PURPOSE_TYPES.map((purpose) => {
      const keysRaw = map[buildConfigKey(purpose, provider, "KEYS")] ?? "";
      const model = map[buildConfigKey(purpose, provider, "MODEL")] ?? AI_DEFAULT_MODELS[provider];
      const keys = splitKeyList(keysRaw);
      return {
        purpose,
        keyCount: keys.length,
        maskedKeys: keys.map((k) => maskKey(decryptSecret(k))),
        model,
        configured: keys.length > 0,
      };
    }),
  }));
}

export async function addAiKeys(
  provider: ProviderType,
  purpose: PurposeType,
  keys: string[],
  actorId: number
): Promise<{ added: number }> {
  const configKey = buildConfigKey(purpose, provider, "KEYS");
  const existingKeys = splitKeyList(await getRawConfigValue(configKey)).map(decryptSecret);
  const merged = Array.from(new Set([...existingKeys, ...keys]));

  const added = merged.length - existingKeys.length;
  await saveConfigs([{ key: configKey, value: merged.map(encryptSecret).join(",") }], actorId, {
    action: "ai_keys_added",
    details: { provider, purpose, count: added },
  });
  return { added };
}

export async function setProviderModel(
  provider: ProviderType,
  purpose: PurposeType,
  model: string,
  actorId: number
): Promise<void> {
  await saveConfigs([{ key: buildConfigKey(purpose, provider, "MODEL"), value: model }], actorId, {
    action: "ai_model_changed",
    details: { provider, purpose, model },
  });
}

export async function deleteAiKey(
  provider: ProviderType,
  purpose: PurposeType,
  keyIndex: number,
  actorId: number
): Promise<void> {
  const configKey = buildConfigKey(purpose, provider, "KEYS");
  const raw = await getRawConfigValue(configKey);
  if (raw === null) return;

  const keys = splitKeyList(raw);
  if (keys.splice(keyIndex, 1).length === 0) return;
  await saveConfigs([{ key: configKey, value: keys.join(",") }], actorId, {
    action: "ai_key_removed",
    details: { provider, purpose },
  });
}

export async function testAiKey(
  provider: ProviderType,
  apiKey: string,
  model?: string
): Promise<{ success: boolean; model: string; latencyMs: number; error?: string }> {
  const testModel = normalizeProviderModel(
    provider,
    model ?? AI_DEFAULT_MODELS[provider]
  );
  const start = Date.now();
  const testPrompt = "Reply with exactly: OK";

  try {
    const { generateText } = await import("ai");
    const aiModel = buildLanguageModel(provider, apiKey, testModel);
    await generateText({
      model: aiModel,
      prompt: testPrompt,
      maxOutputTokens: 5,
      abortSignal: AbortSignal.timeout(AI_KEY_TEST_TIMEOUT_MS),
    });
    return { success: true, model: testModel, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      success: false,
      model: testModel,
      latencyMs: Date.now() - start,
      error: errorMessage(err, "Unknown error"),
    };
  }
}

/** Tests the stored key at `keyIndex`, as numbered in getAiKeysSummary(). */
export async function testStoredAiKey(
  provider: ProviderType,
  purpose: PurposeType,
  keyIndex: number
): ReturnType<typeof testAiKey> {
  const raw = await getRawConfigValue(buildConfigKey(purpose, provider, "KEYS"));
  const storedKey = splitKeyList(raw)[keyIndex];
  if (!storedKey) throw new AppError("NOT_FOUND", "No key found at that index.", 404);
  return testAiKey(provider, decryptSecret(storedKey));
}

export async function bulkUpdateConfigs(
  configs: Array<{ key: string; value: string }>,
  actorId: number
): Promise<void> {
  const settings = configs.map(({ key, value }) => ({ key, value: isKeyListConfig(key) ? encryptKeyList(value) : value }));
  await saveConfigs(settings, actorId, {
    action: "ai_settings_changed",
    details: { settings: configs.map(({ key }) => key).join(", ") },
  });
}
