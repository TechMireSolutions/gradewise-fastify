/** The AI key that pays for an institute's exams. It is never shown again after it is saved. */
import { APICallError, RetryError } from "ai";
import { and, eq } from "drizzle-orm";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { db } from "../../db/index.js";
import { instituteAiKeys } from "../../db/schema.js";
import { decryptSecret } from "../../utils/crypto.js";
import { AppError, errorMessage } from "../../utils/errors.js";
import { encryptGeminiKey, GEMINI_MODEL, GEMINI_PROVIDER, testGeminiApiKey } from "../config/byok.service.js";

export const INSTITUTE_KEY_PROBLEM = "INSTITUTE_KEY_PROBLEM";

/** `rejected`: the key does not work until someone changes it. `limit`: it may work again later. */
export type KeyProblem = "rejected" | "limit";

/** What a failed request says about the key, or null when the fault lies elsewhere. */
export function keyProblemOf(error: unknown): KeyProblem | null {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  if (!APICallError.isInstance(cause)) return null;
  if (cause.statusCode === 429) return "limit";
  if (cause.statusCode === 401 || cause.statusCode === 403) return "rejected";
  // Google answers 400 to a wrong or expired key.
  return cause.statusCode === 400 && /api[ _]key/i.test(cause.message) ? "rejected" : null;
}

async function findKey(instituteId: number) {
  const [row] = await db
    .select()
    .from(instituteAiKeys)
    .where(eq(instituteAiKeys.instituteId, instituteId))
    .limit(1);
  return row;
}

type UsedKey = Pick<typeof instituteAiKeys.$inferSelect, "instituteId" | "encryptedApiKey" | "problem">;

/**
 * Remembers how the last request went, for the warning on the institute's page. A request that
 * began with a key which was replaced meanwhile says nothing about the new one.
 */
async function saveProblem({ instituteId, encryptedApiKey }: UsedKey, problem: KeyProblem | null): Promise<void> {
  try {
    await db
      .update(instituteAiKeys)
      .set({ problem, problemAt: problem ? new Date() : null })
      .where(and(eq(instituteAiKeys.instituteId, instituteId), eq(instituteAiKeys.encryptedApiKey, encryptedApiKey)));
  } catch (err) {
    console.error(`[Institute ${instituteId}] Could not save the state of the AI key:`, errorMessage(err));
  }
}

/** Notes only changes, so that a whole class starting an exam does not write the same thing again and again. */
function watchKey(key: UsedKey) {
  let known = key.problem;
  return (error: unknown): void => {
    const problem = error === null ? null : keyProblemOf(error);
    if ((error !== null && problem === null) || problem === known) return;
    known = problem;
    void saveProblem(key, problem);
  };
}

export interface InstituteKeyStatus {
  hasGeminiApiKey: boolean;
  problem: KeyProblem | null;
  problemAt: Date | null;
}

export async function getInstituteKeyStatus(instituteId: number): Promise<InstituteKeyStatus> {
  const row = await findKey(instituteId);
  return {
    hasGeminiApiKey: row !== undefined,
    problem: (row?.problem as KeyProblem | null | undefined) ?? null,
    problemAt: row?.problemAt ?? null,
  };
}

export async function saveInstituteKey(instituteId: number, apiKey: string): Promise<InstituteKeyStatus> {
  const values = {
    encryptedApiKey: encryptGeminiKey(apiKey),
    model: GEMINI_MODEL,
    problem: null,
    problemAt: null,
    updatedAt: new Date(),
  };
  await db
    .insert(instituteAiKeys)
    .values({ instituteId, ...values })
    .onConflictDoUpdate({ target: instituteAiKeys.instituteId, set: values });
  return getInstituteKeyStatus(instituteId);
}

export async function removeInstituteKey(instituteId: number): Promise<InstituteKeyStatus> {
  await db.delete(instituteAiKeys).where(eq(instituteAiKeys.instituteId, instituteId));
  return getInstituteKeyStatus(instituteId);
}

export async function testInstituteKey(instituteId: number) {
  const row = await findKey(instituteId);
  if (!row) throw new AppError("GEMINI_KEY_NOT_SAVED", "This institute has no AI key yet.", 400);
  return testGeminiApiKey(decryptSecret(row.encryptedApiKey), row.model, watchKey(row));
}

/** The institute's key. Stops when there is none that works: another key must never pay instead. */
export async function requireInstituteKey(instituteId: number): Promise<EphemeralProviderConfig> {
  const row = await findKey(instituteId);
  if (!row || row.problem === "rejected") {
    throw new AppError(
      INSTITUTE_KEY_PROBLEM,
      row
        ? "The institute's AI key does not work. Its owner can test or replace it in the institute's settings."
        : "This institute has no AI key yet. Its owner can add one in the institute's settings.",
      422
    );
  }
  return {
    provider: GEMINI_PROVIDER,
    apiKey: decryptSecret(row.encryptedApiKey),
    model: row.model,
    onResult: watchKey(row),
  };
}
