import { APICallError, RetryError } from "ai";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rows: vi.fn(), set: vi.fn(), where: vi.fn(), policy: vi.fn(), instructorKey: vi.fn() }));
vi.mock("../../db/index.js", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.rows() }) }) }),
    update: () => ({ set: (values: unknown) => (mocks.set(values), { where: async (condition: unknown) => mocks.where(condition) }) }),
  },
}));
vi.mock("../../utils/crypto.js", () => ({ decryptSecret: () => "the-key" }));
vi.mock("../config/byok.service.js", () => ({
  GEMINI_PROVIDER: "gemini",
  GEMINI_MODEL: "a-model",
  enforceStudentByokPolicy: mocks.policy,
  getInstructorEphemeralProvider: mocks.instructorKey,
}));

import { resolveAssessmentAiKey, resolveGradingKey } from "../config/assessment-ai-key.js";
import { keyProblemOf } from "./institute-ai-key.service.js";

const failure = (statusCode: number, message = "Refused") =>
  new APICallError({ message, statusCode, url: "https://ai.example.test", requestBodyValues: {} });
const saved = { instituteId: 3, encryptedApiKey: "x", model: "a-model", problem: null as string | null };
const ofInstitute = { instructorId: 2, instituteId: 3 };
const ofTeacher = { instructorId: 2, instituteId: null };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rows.mockReturnValue([saved]);
});

describe("what a failure says about the key", () => {
  it.each([
    [failure(429), "limit"],
    [failure(403), "rejected"],
    [failure(400, "API key not valid. Please pass a valid API key."), "rejected"],
    [failure(400, "The request is too long."), null],
    [failure(503), null],
    [new Error("timeout"), null],
    [new RetryError({ message: "Gave up", reason: "maxRetriesExceeded", errors: [failure(429)] }), "limit"],
  ])("%s", (error, expected) => {
    expect(keyProblemOf(error)).toBe(expected);
  });
});

describe("whose key pays", () => {
  it("uses only the institute's for writing", async () => {
    expect(await resolveAssessmentAiKey(ofInstitute)).toMatchObject({ apiKey: "the-key" });
    expect(mocks.instructorKey).not.toHaveBeenCalled();
  });

  it.each([[[]], [[{ ...saved, problem: "rejected" }]]])("stops without a working one", async (rows) => {
    mocks.rows.mockReturnValue(rows);
    await expect(resolveAssessmentAiKey(ofInstitute)).rejects.toMatchObject({ code: "INSTITUTE_KEY_PROBLEM" });
  });

  it("tries again after a limit, because that passes", async () => {
    mocks.rows.mockReturnValue([{ ...saved, problem: "limit" }]);
    await expect(resolveAssessmentAiKey(ofInstitute)).resolves.toMatchObject({ apiKey: "the-key" });
  });

  it("never grades an institute's exam with the student's or the platform's", async () => {
    const typed = { provider: "gemini", apiKey: "typed", model: "a-model" } as const;
    expect(await resolveGradingKey(ofInstitute, 1, typed)).toMatchObject({ ephemeralProvider: { apiKey: "the-key" } });
    mocks.rows.mockReturnValue([]);
    expect(await resolveGradingKey(ofInstitute, 1, typed)).toEqual({ isUnavailable: true });
    expect(mocks.policy).not.toHaveBeenCalled();
  });

  it("leaves private work as it was", async () => {
    mocks.instructorKey.mockResolvedValue(null);
    expect(await resolveAssessmentAiKey(ofTeacher)).toBeUndefined();
    await resolveGradingKey(ofTeacher, 1);
    expect(mocks.policy).toHaveBeenCalledWith(undefined, 1);
  });
});

describe("the warning about a key", () => {
  it("is saved once, and cleared when the key works again", async () => {
    const key = await resolveAssessmentAiKey(ofInstitute);
    key?.onResult?.(failure(429));
    key?.onResult?.(failure(429));
    key?.onResult?.(new Error("timeout"));
    expect(mocks.set).toHaveBeenCalledTimes(1);
    expect(mocks.set).toHaveBeenLastCalledWith({ problem: "limit", problemAt: expect.any(Date) });
    key?.onResult?.(null);
    expect(mocks.set).toHaveBeenLastCalledWith({ problem: null, problemAt: null });
    // Only the key that was used: a new one saved meanwhile must not be blamed.
    expect(new PgDialect().sqlToQuery(mocks.where.mock.calls[0]?.[0]).params).toEqual([3, saved.encryptedApiKey]);
  });
});
