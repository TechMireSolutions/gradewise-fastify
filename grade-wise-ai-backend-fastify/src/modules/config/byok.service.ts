import { and, eq, or } from "drizzle-orm";
import { db, systemConfigs, userAiKeys } from "../../db/index.js";
import { AI_DEFAULT_MODELS, detectProviderFromKey } from "../../ai/constants.js";
import {
  generateContent,
  redactEphemeralKey,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import { decryptSecret, encryptSecret } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";

export const BYOK_MODES = ["disabled", "optional", "required"] as const;
export type ByokMode = (typeof BYOK_MODES)[number];

export interface ByokPolicy {
  instructor: ByokMode;
  student: ByokMode;
}

export const GEMINI_PROVIDER = "gemini";
export const GEMINI_MODEL = AI_DEFAULT_MODELS.gemini;

const POLICY_KEYS: Record<keyof ByokPolicy, string> = {
  instructor: "BYOK_INSTRUCTOR_MODE",
  student: "BYOK_STUDENT_MODE",
};

function parseMode(value: string | null | undefined): ByokMode {
  return value === "disabled" || value === "required" ? value : "optional";
}

function assertMode(value: unknown, field: string): ByokMode {
  if (value === "disabled" || value === "optional" || value === "required") {
    return value;
  }
  throw new AppError("INVALID_BYOK_POLICY", `Invalid BYOK mode for ${field}.`, 400);
}

/** Current dynamic BYOK policy, defaulting to optional for both roles. */
export async function getByokPolicy(): Promise<ByokPolicy> {
  const rows = await db
    .select({ configKey: systemConfigs.configKey, configValue: systemConfigs.configValue })
    .from(systemConfigs)
    .where(
      or(
        eq(systemConfigs.configKey, POLICY_KEYS.instructor),
        eq(systemConfigs.configKey, POLICY_KEYS.student)
      )
    );
  const values = new Map(rows.map((row) => [row.configKey, row.configValue]));
  return {
    instructor: parseMode(values.get(POLICY_KEYS.instructor)),
    student: parseMode(values.get(POLICY_KEYS.student)),
  };
}

async function upsertConfig(key: string, value: string): Promise<void> {
  const [existing] = await db
    .select({ id: systemConfigs.id })
    .from(systemConfigs)
    .where(eq(systemConfigs.configKey, key))
    .limit(1);
  if (existing) {
    await db
      .update(systemConfigs)
      .set({ configValue: value, updatedAt: new Date() })
      .where(eq(systemConfigs.id, existing.id));
  } else {
    await db.insert(systemConfigs).values({ configKey: key, configValue: value });
  }
}

export async function setByokPolicy(policy: {
  instructor: unknown;
  student: unknown;
}): Promise<ByokPolicy> {
  const next: ByokPolicy = {
    instructor: assertMode(policy.instructor, "instructor"),
    student: assertMode(policy.student, "student"),
  };
  await upsertConfig(POLICY_KEYS.instructor, next.instructor);
  await upsertConfig(POLICY_KEYS.student, next.student);
  return next;
}

export async function getInstructorGeminiKeyStatus(
  userId: number
): Promise<{ hasGeminiApiKey: boolean }> {
  const [row] = await db
    .select({ id: userAiKeys.id })
    .from(userAiKeys)
    .where(and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER)))
    .limit(1);
  return { hasGeminiApiKey: Boolean(row) };
}

/**
 * Saves an instructor's Gemini key encrypted at rest. Returns only status —
 * the key is never returned or logged.
 */
export async function saveInstructorGeminiKey(
  userId: number,
  apiKey: string
): Promise<{ hasGeminiApiKey: boolean }> {
  const trimmed = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!trimmed) {
    throw new AppError("INVALID_GEMINI_KEY", "Enter a Gemini API key.", 400);
  }
  if (trimmed.length > 4096) {
    throw new AppError("INVALID_GEMINI_KEY", "The Gemini API key is too long.", 400);
  }
  if (detectProviderFromKey(trimmed) !== GEMINI_PROVIDER) {
    throw new AppError(
      "INVALID_GEMINI_KEY",
      "Only Google Gemini API keys are supported. Paste a key created in Google AI Studio.",
      400
    );
  }

  const encryptedApiKey = encryptSecret(trimmed);
  const [existing] = await db
    .select({ id: userAiKeys.id })
    .from(userAiKeys)
    .where(and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER)))
    .limit(1);

  if (existing) {
    await db
      .update(userAiKeys)
      .set({ encryptedApiKey, model: GEMINI_MODEL, updatedAt: new Date() })
      .where(eq(userAiKeys.id, existing.id));
  } else {
    await db.insert(userAiKeys).values({
      userId,
      provider: GEMINI_PROVIDER,
      encryptedApiKey,
      model: GEMINI_MODEL,
    });
  }
  return { hasGeminiApiKey: true };
}

export async function removeInstructorGeminiKey(
  userId: number
): Promise<{ hasGeminiApiKey: boolean }> {
  await db
    .delete(userAiKeys)
    .where(and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER)));
  return { hasGeminiApiKey: false };
}

export interface GeminiKeyTestResult {
  success: boolean;
  latencyMs: number;
  error?: string;
}

/**
 * Tests a Gemini API key with a minimal request. Never returns or logs the key.
 */
export async function testGeminiApiKey(
  apiKey: string,
  model = GEMINI_MODEL
): Promise<GeminiKeyTestResult> {
  const trimmed = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!trimmed) {
    return { success: false, latencyMs: 0, error: "Enter a Gemini API key." };
  }
  if (trimmed.length > 4096) {
    return { success: false, latencyMs: 0, error: "The Gemini API key is too long." };
  }
  if (detectProviderFromKey(trimmed) !== GEMINI_PROVIDER) {
    return {
      success: false,
      latencyMs: 0,
      error: "Only Google Gemini API keys are supported.",
    };
  }

  const start = Date.now();
  try {
    await generateContent("Reply with exactly: OK", {
      maxOutputTokens: 5,
      temperature: 0,
      ephemeralProvider: {
        provider: GEMINI_PROVIDER,
        apiKey: trimmed,
        model: model || GEMINI_MODEL,
      },
    });
    return { success: true, latencyMs: Date.now() - start };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini key test failed.";
    return {
      success: false,
      latencyMs: Date.now() - start,
      error: redactEphemeralKey(message, trimmed),
    };
  }
}

/** Tests the saved instructor key; returns a clear error when none is saved. */
export async function testSavedInstructorGeminiKey(
  userId: number
): Promise<GeminiKeyTestResult> {
  const [row] = await db
    .select({ encryptedApiKey: userAiKeys.encryptedApiKey, model: userAiKeys.model })
    .from(userAiKeys)
    .where(and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER)))
    .limit(1);
  if (!row) {
    throw new AppError(
      "GEMINI_KEY_NOT_SAVED",
      "No Gemini API key is saved for your account.",
      400
    );
  }
  return testGeminiApiKey(
    decryptSecret(row.encryptedApiKey),
    row.model || GEMINI_MODEL
  );
}

/**
 * Resolves the instructor's stored Gemini key according to Super Admin policy.
 * Returns null when platform providers should be used. Throws when policy is
 * "required" and the instructor has not saved a key.
 */
export async function getInstructorEphemeralProvider(
  instructorId: number
): Promise<EphemeralProviderConfig | null> {
  const policy = await getByokPolicy();
  if (policy.instructor === "disabled") return null;

  const [row] = await db
    .select({ encryptedApiKey: userAiKeys.encryptedApiKey, model: userAiKeys.model })
    .from(userAiKeys)
    .where(and(eq(userAiKeys.userId, instructorId), eq(userAiKeys.provider, GEMINI_PROVIDER)))
    .limit(1);

  if (!row) {
    if (policy.instructor === "required") {
      throw new AppError(
        "INSTRUCTOR_GEMINI_KEY_REQUIRED",
        "Super Admin requires instructors to save a Gemini API key before using AI generation. Add one in Profile → Gemini API key.",
        400
      );
    }
    return null;
  }

  return {
    provider: GEMINI_PROVIDER,
    apiKey: decryptSecret(row.encryptedApiKey),
    model: row.model || GEMINI_MODEL,
  };
}

/**
 * Role-agnostic accessors for a user's saved Gemini key. Plaintext is never
 * returned; used by instructor Profile and student exam setup.
 */
export function getUserGeminiKeyStatus(userId: number) {
  return getInstructorGeminiKeyStatus(userId);
}

export function saveUserGeminiKey(userId: number, apiKey: string) {
  return saveInstructorGeminiKey(userId, apiKey);
}

export function removeUserGeminiKey(userId: number) {
  return removeInstructorGeminiKey(userId);
}

/** Resolves a user's saved Gemini key for ephemeral use at grading time. */
export async function getUserSavedGeminiProvider(
  userId: number
): Promise<EphemeralProviderConfig | null> {
  const [row] = await db
    .select({ encryptedApiKey: userAiKeys.encryptedApiKey, model: userAiKeys.model })
    .from(userAiKeys)
    .where(and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER)))
    .limit(1);
  if (!row) return null;
  return {
    provider: GEMINI_PROVIDER,
    apiKey: decryptSecret(row.encryptedApiKey),
    model: row.model || GEMINI_MODEL,
  };
}

/**
 * Applies the dynamic student policy at submission time.
 * - disabled: ignore any supplied BYOK and use platform grading
 * - optional: use supplied BYOK when present
 * - required: fail clearly when missing
 */
export async function enforceStudentByokPolicy(
  byok?: EphemeralProviderConfig,
  userId?: number
): Promise<EphemeralProviderConfig | undefined> {
  const policy = await getByokPolicy();
  if (policy.student === "disabled") return undefined;
  // A saved encrypted key for this student is used when no ephemeral key was
  // supplied at submit time (e.g. returning student or timer auto-submit).
  if (!byok && userId !== undefined) {
    byok = (await getUserSavedGeminiProvider(userId)) ?? undefined;
  }
  if (!byok) {
    if (policy.student === "required") {
      throw new AppError(
        "STUDENT_GEMINI_KEY_REQUIRED",
        "Super Admin requires students to provide a Gemini API key before submitting. Add it in the exam setup screen.",
        400
      );
    }
    return undefined;
  }
  if (byok.provider !== GEMINI_PROVIDER) {
    throw new AppError(
      "INVALID_GEMINI_KEY",
      "Only Google Gemini API keys are supported.",
      400
    );
  }
  return byok;
}
