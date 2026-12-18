import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "../../db/index.js";
import { encryptSecret } from "../../utils/crypto.js";
import {
  enforceStudentByokPolicy,
  getByokPolicy,
  getInstructorEphemeralProvider,
  getInstructorGeminiKeyStatus,
  removeInstructorGeminiKey,
  saveInstructorGeminiKey,
  setByokPolicy,
} from "./byok.service.js";

process.env["ENCRYPTION_KEY"] = "test-byok-encryption-key";

function makeChain(result: unknown[]) {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(() => Promise.resolve(result)),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  Object.defineProperty(chain, "then", {
    value: (resolve: (value: unknown[]) => unknown) => resolve(result),
  });
  return chain;
}

function mockSelect(...results: unknown[][]) {
  const spy = vi.spyOn(db, "select");
  for (const result of results) {
    spy.mockReturnValueOnce(makeChain(result) as never);
  }
  return spy;
}

const GEMINI_KEY = `AIza${"a".repeat(35)}`;

describe("BYOK policy service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults both roles to optional when no policy rows exist", async () => {
    mockSelect([]);
    await expect(getByokPolicy()).resolves.toEqual({
      instructor: "optional",
      student: "optional",
    });
  });

  it("reads stored policy modes", async () => {
    mockSelect([
      { configKey: "BYOK_INSTRUCTOR_MODE", configValue: "required" },
      { configKey: "BYOK_STUDENT_MODE", configValue: "disabled" },
    ]);
    await expect(getByokPolicy()).resolves.toEqual({
      instructor: "required",
      student: "disabled",
    });
  });

  it("rejects invalid policy modes", async () => {
    await expect(
      setByokPolicy({ instructor: "sometimes", student: "optional" })
    ).rejects.toMatchObject({ code: "INVALID_BYOK_POLICY" });
  });

  it("saves policy values into system config", async () => {
    mockSelect([], []);
    const insertValues = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(db, "insert").mockReturnValue({ values: insertValues } as never);

    await expect(
      setByokPolicy({ instructor: "required", student: "disabled" })
    ).resolves.toEqual({ instructor: "required", student: "disabled" });

    expect(insertValues).toHaveBeenCalledWith({
      configKey: "BYOK_INSTRUCTOR_MODE",
      configValue: "required",
    });
    expect(insertValues).toHaveBeenCalledWith({
      configKey: "BYOK_STUDENT_MODE",
      configValue: "disabled",
    });
  });

  it("ignores student BYOK when policy is disabled", async () => {
    mockSelect([{ configKey: "BYOK_STUDENT_MODE", configValue: "disabled" }]);
    await expect(
      enforceStudentByokPolicy({
        provider: "gemini",
        apiKey: GEMINI_KEY,
        model: "gemini-2.5-flash",
      })
    ).resolves.toBeUndefined();
  });

  it("requires student BYOK when policy is required", async () => {
    mockSelect([{ configKey: "BYOK_STUDENT_MODE", configValue: "required" }]);
    await expect(enforceStudentByokPolicy(undefined)).rejects.toMatchObject({
      code: "STUDENT_GEMINI_KEY_REQUIRED",
    });
  });

  it("passes through a supplied Gemini student key when optional", async () => {
    mockSelect([{ configKey: "BYOK_STUDENT_MODE", configValue: "optional" }]);
    const byok = {
      provider: "gemini" as const,
      apiKey: GEMINI_KEY,
      model: "gemini-2.5-flash",
    };
    await expect(enforceStudentByokPolicy(byok)).resolves.toEqual(byok);
  });
});

describe("instructor Gemini key service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("reports key status as a boolean only", async () => {
    mockSelect([{ id: 1 }]);
    await expect(getInstructorGeminiKeyStatus(7)).resolves.toEqual({
      hasGeminiApiKey: true,
    });

    mockSelect([]);
    await expect(getInstructorGeminiKeyStatus(7)).resolves.toEqual({
      hasGeminiApiKey: false,
    });
  });

  it("rejects non-Gemini keys and accepts Gemini keys encrypted at rest", async () => {
    await expect(
      saveInstructorGeminiKey(7, "sk-openai-key")
    ).rejects.toMatchObject({ code: "INVALID_GEMINI_KEY" });

    mockSelect([]);
    const insertValues = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(db, "insert").mockReturnValue({ values: insertValues } as never);

    await expect(saveInstructorGeminiKey(7, GEMINI_KEY)).resolves.toEqual({
      hasGeminiApiKey: true,
    });

    const inserted = insertValues.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(inserted["provider"]).toBe("gemini");
    expect(inserted["model"]).toBe("gemini-2.5-flash");
    expect(inserted["encryptedApiKey"]).not.toBe(GEMINI_KEY);
    expect(String(inserted["encryptedApiKey"])).toMatch(/^enc:/);
  });

  it("removes a saved instructor key", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const del = vi.spyOn(db, "delete").mockReturnValue({ where } as never);
    await expect(removeInstructorGeminiKey(7)).resolves.toEqual({
      hasGeminiApiKey: false,
    });
    expect(del).toHaveBeenCalledTimes(1);
    expect(where).toHaveBeenCalledTimes(1);
  });

  it("returns null when optional and no key is stored", async () => {
    mockSelect(
      [{ configKey: "BYOK_INSTRUCTOR_MODE", configValue: "optional" }],
      []
    );
    await expect(getInstructorEphemeralProvider(7)).resolves.toBeNull();
  });

  it("throws when required and no key is stored", async () => {
    mockSelect(
      [{ configKey: "BYOK_INSTRUCTOR_MODE", configValue: "required" }],
      []
    );
    await expect(getInstructorEphemeralProvider(7)).rejects.toMatchObject({
      code: "INSTRUCTOR_GEMINI_KEY_REQUIRED",
    });
  });

  it("decrypts the stored key for an optional instructor", async () => {
    const encrypted = encryptSecret(GEMINI_KEY);
    mockSelect(
      [{ configKey: "BYOK_INSTRUCTOR_MODE", configValue: "optional" }],
      [{ encryptedApiKey: encrypted, model: "gemini-2.5-flash" }]
    );
    await expect(getInstructorEphemeralProvider(7)).resolves.toEqual({
      provider: "gemini",
      apiKey: GEMINI_KEY,
      model: "gemini-2.5-flash",
    });
  });

  it("uses platform providers when instructor policy is disabled", async () => {
    mockSelect([{ configKey: "BYOK_INSTRUCTOR_MODE", configValue: "disabled" }]);
    await expect(getInstructorEphemeralProvider(7)).resolves.toBeNull();
  });
});
