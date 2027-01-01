import { and, eq, or } from "drizzle-orm";
import { db, systemConfigs, userAiKeys } from "../../db/index.js";
import { AI_DEFAULT_MODELS, detectProviderFromKey } from "../../ai/constants.js";
import {
  generateContent,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import { decryptSecret, encryptSecret } from "../../utils/crypto.js";
import { redactApiKey } from "../../utils/api-keys.js";
import { AppError, errorMessage } from "../../utils/errors.js";
import { MAX_API_KEY_LENGTH } from "../../schemas/common.js";
import { saveConfigs } from "./config-store.js";
import { ByokModeEnum, type ByokMode } from "./config.schema.js";

interface ByokPolicy {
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
  return ByokModeEnum.safeParse(value).data ?? "optional";
}

function assertMode(value: unknown, field: string): ByokMode {
  const mode = ByokModeEnum.safeParse(value);
  if (mode.success) return mode.data;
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

export async function setByokPolicy(policy: {
  instructor: unknown;
  student: unknown;
}, actorId: number): Promise<ByokPolicy> {
  const next: ByokPolicy = {
    instructor: assertMode(policy.instructor, "instructor"),
    student: assertMode(policy.student, "student"),
  };
  await saveConfigs(
    [
      { key: POLICY_KEYS.instructor, value: next.instructor },
      { key: POLICY_KEYS.student, value: next.student },
    ],
    actorId,
    { action: "ai_key_policy_changed", details: { ...next } }
  );
  return next;
}

function savedGeminiKeyOf(userId: number) {
  return and(eq(userAiKeys.userId, userId), eq(userAiKeys.provider, GEMINI_PROVIDER));
}

async function findSavedGeminiKey(userId: number) {
  const [row] = await db.select().from(userAiKeys).where(savedGeminiKeyOf(userId)).limit(1);
  return row;
}

/** Explains what is wrong with a typed key, or returns null when it looks usable. */
function geminiKeyProblem(apiKey: string): string | null {
  if (!apiKey) return "Enter a Gemini API key.";
  if (apiKey.length > MAX_API_KEY_LENGTH) return "The Gemini API key is too long.";
  if (detectProviderFromKey(apiKey) !== GEMINI_PROVIDER) {
    return "Only Google Gemini API keys are supported. Paste a key created in Google AI Studio.";
  }
  return null;
}

/** Checks a typed key and returns it as it is stored. */
export function encryptGeminiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  const problem = geminiKeyProblem(trimmed);
  if (problem) throw new AppError("INVALID_GEMINI_KEY", problem, 400);
  return encryptSecret(trimmed);
}

export async function getUserGeminiKeyStatus(
  userId: number
): Promise<{ hasGeminiApiKey: boolean }> {
  return { hasGeminiApiKey: Boolean(await findSavedGeminiKey(userId)) };
}

/**
 * Saves a user's Gemini key encrypted at rest. Returns only status —
 * the key is never returned or logged.
 */
export async function saveUserGeminiKey(
  userId: number,
  apiKey: string
): Promise<{ hasGeminiApiKey: boolean }> {
  const encryptedApiKey = encryptGeminiKey(apiKey);
  const existing = await findSavedGeminiKey(userId);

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

export async function removeUserGeminiKey(
  userId: number
): Promise<{ hasGeminiApiKey: boolean }> {
  await db
    .delete(userAiKeys)
    .where(savedGeminiKeyOf(userId));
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
  model = GEMINI_MODEL,
  onResult?: EphemeralProviderConfig["onResult"]
): Promise<GeminiKeyTestResult> {
  const trimmed = apiKey.trim();
  const problem = geminiKeyProblem(trimmed);
  if (problem) return { success: false, latencyMs: 0, error: problem };

  const start = Date.now();
  try {
    await generateContent("Reply with exactly: OK", {
      maxOutputTokens: 5,
      temperature: 0,
      ephemeralProvider: {
        provider: GEMINI_PROVIDER,
        apiKey: trimmed,
        model: model || GEMINI_MODEL,
        onResult,
      },
    });
    return { success: true, latencyMs: Date.now() - start };
  } catch (err) {
    const message = errorMessage(err, "Gemini key test failed.");
    return {
      success: false,
      latencyMs: Date.now() - start,
      error: redactApiKey(message, trimmed),
    };
  }
}

/** Tests the saved key; returns a clear error when none is saved. */
export async function testSavedUserGeminiKey(
  userId: number
): Promise<GeminiKeyTestResult> {
  const saved = await getUserSavedGeminiProvider(userId);
  if (!saved) {
    throw new AppError(
      "GEMINI_KEY_NOT_SAVED",
      "No Gemini API key is saved for your account.",
      400
    );
  }
  return testGeminiApiKey(saved.apiKey, saved.model);
}

/**
 * Resolves the instructor's stored Gemini key according to the key policy.
 * Returns null when platform providers should be used. Throws when policy is
 * "required" and the instructor has not saved a key.
 */
export async function getInstructorEphemeralProvider(
  instructorId: number
): Promise<EphemeralProviderConfig | null> {
  const policy = await getByokPolicy();
  if (policy.instructor === "disabled") return null;

  const saved = await getUserSavedGeminiProvider(instructorId);
  if (!saved && policy.instructor === "required") {
    throw new AppError(
      "INSTRUCTOR_GEMINI_KEY_REQUIRED",
      "The administrator requires instructors to save a Gemini API key before using AI generation. Add one in Profile → Gemini API key.",
      400
    );
  }
  return saved;
}

/** Resolves a user's saved Gemini key for ephemeral use at grading time. */
export async function getUserSavedGeminiProvider(
  userId: number
): Promise<EphemeralProviderConfig | null> {
  const row = await findSavedGeminiKey(userId);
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
        "The administrator requires students to provide a Gemini API key before submitting. Add it in Profile → Gemini API key or on the exam setup screen.",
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
