import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const select = vi.fn();
vi.mock("../db/index.js", () => ({
  db: { select: (...args: unknown[]) => select(...args) },
  systemConfigs: {},
}));

import {
  callWithRotation,
  getGradingProviders,
  getTextProviders,
  invalidateConfigCache,
} from "./providers.js";

function mockConfigs(rows: Array<{ configKey: string; configValue: string }>) {
  select.mockReturnValue({ from: vi.fn().mockResolvedValue(rows) });
}

describe("grading provider tier", () => {
  beforeEach(() => {
    select.mockReset();
    invalidateConfigCache();
  });

  it("falls back to the text pool when no grading keys are configured", async () => {
    mockConfigs([
      { configKey: "TEXT_OPENAI_KEYS", configValue: "sk-text-key" },
      { configKey: "TEXT_OPENAI_MODEL", configValue: "gpt-4o-mini" },
    ]);

    const grading = await getGradingProviders();

    expect(grading).toHaveLength(1);
    expect(grading[0]?.type).toBe("openai");
    expect(grading[0]?.id).toBe("text-openai-0");
    expect(grading[0]?.modelName).toBe("gpt-4o-mini");
  });

  it("uses the grading pool when grading keys are configured", async () => {
    mockConfigs([
      { configKey: "TEXT_OPENAI_KEYS", configValue: "sk-text-key" },
      { configKey: "TEXT_OPENAI_MODEL", configValue: "gpt-4o-mini" },
      { configKey: "GRADING_OPENAI_KEYS", configValue: "sk-grading-key" },
      { configKey: "GRADING_OPENAI_MODEL", configValue: "gpt-4o-mini" },
    ]);

    const grading = await getGradingProviders();

    expect(grading).toHaveLength(1);
    expect(grading[0]?.id).toBe("grading-openai-0");
    expect(grading[0]?.modelName).toBe("gpt-4o-mini");
  });

  it("selects the grading pool for callWithRotation('grading')", async () => {
    mockConfigs([
      { configKey: "TEXT_OPENAI_KEYS", configValue: "sk-text-key" },
      { configKey: "GRADING_OPENAI_KEYS", configValue: "sk-grading-key" },
    ]);

    const seen: string[] = [];
    const result = await callWithRotation("grading", async (provider) => {
      seen.push(provider.id);
      return "ok";
    });

    expect(result).toBe("ok");
    expect(seen).toEqual(["grading-openai-0"]);
  });
});

describe("legacy *_AI_KEYS fallback isolation", () => {
  beforeEach(() => {
    select.mockReset();
    invalidateConfigCache();
  });

  it("ignores legacy TEXT_AI_KEYS when per-provider keys are configured", async () => {
    mockConfigs([
      { configKey: "TEXT_OPENAI_KEYS", configValue: "sk-openai-key" },
      { configKey: "TEXT_AI_KEYS", configValue: "gsk_legacy_groq_key" },
    ]);

    const providers = await getTextProviders();

    expect(providers).toHaveLength(1);
    expect(providers[0]?.type).toBe("openai");
    expect(providers[0]?.id).toBe("text-openai-0");
  });

  it("routes legacy TEXT_AI_KEYS strictly to their detected provider and skips unrecognized keys", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockConfigs([
      { configKey: "TEXT_AI_KEYS", configValue: "gsk_legacy_groq_key,AIzaLegacyGeminiKey,unknown-format-key" },
    ]);

    const providers = await getTextProviders();

    expect(providers).toHaveLength(2);
    expect(providers.map((p) => p.type)).toEqual(["groq", "gemini"]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});

describe("callWithRotation time limit", () => {
  it("stops trying providers once the time budget is spent", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      invalidateConfigCache();
      mockConfigs([{ configKey: "GRADING_OPENAI_KEYS", configValue: "sk-slow-a,sk-slow-b,sk-slow-c" }]);

      const quickFailures = vi.fn().mockRejectedValue(new Error("bad key"));
      await expect(callWithRotation("grading", quickFailures)).rejects.toThrow();
      expect(quickFailures).toHaveBeenCalledTimes(3);

      vi.advanceTimersByTime(61_000); // cooldowns end
      const hangs = vi.fn(async () => {
        vi.advanceTimersByTime(60_000);
        throw new Error("timed out");
      });
      await expect(callWithRotation("grading", hangs)).rejects.toThrow("timed out");
      expect(hangs).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });
});

describe("callWithRotation cooldowns", () => {
  const httpError = (statusCode: number) => Object.assign(new Error(`HTTP ${statusCode}`), { statusCode });
  const failWith = (error: unknown) => callWithRotation("pdf", async () => { throw error; });
  const succeed = () => callWithRotation("pdf", async (provider) => provider.id);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 3_600_000); // any earlier cooldown is over
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    invalidateConfigCache();
    mockConfigs([{ configKey: "PDF_OPENAI_KEYS", configValue: "sk-only" }]);
  });
  afterEach(() => {
    vi.advanceTimersByTime(61_000);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ["a refused request", httpError(400)],
    ["a timeout", new Error("timed out")],
    ["a provider error", httpError(500)],
  ])("keeps the only key usable after %s, and reports that error", async (_label, error) => {
    await expect(failWith(error)).rejects.toBe(error);
    await expect(succeed()).resolves.toBe("pdf-openai-0");
  });

  it.each([
    ["rate limited", httpError(429)],
    ["rejected", httpError(401)],
    ["rate limited inside the SDK's retry wrapper", Object.assign(new Error("retries"), { lastError: httpError(429) })],
  ])("pauses a key that is %s for a minute", async (_label, error) => {
    await expect(failWith(error)).rejects.toBe(error);
    await expect(succeed()).rejects.toThrow("cooldown");
    vi.advanceTimersByTime(61_000);
    await expect(succeed()).resolves.toBe("pdf-openai-0");
  });

  it("tries each key once for a refused request", async () => {
    mockConfigs([{ configKey: "PDF_OPENAI_KEYS", configValue: "sk-a,sk-b" }]);
    const call = vi.fn().mockRejectedValue(httpError(400));
    await expect(callWithRotation("pdf", call)).rejects.toThrow("HTTP 400");
    expect(call).toHaveBeenCalledTimes(2);
  });
});
