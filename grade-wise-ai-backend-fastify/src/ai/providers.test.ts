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
  hasPictureProvider,
} from "./providers.js";
import { invalidateConfigCache } from "../modules/config/config-cache.js";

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

describe("providers that look at pictures", () => {
  const used = () => callWithRotation("pdf", async ({ id }) => id);
  beforeEach(() => {
    select.mockReset();
    invalidateConfigCache();
  });

  it("uses the keys for PDFs first", async () => {
    mockConfigs([
      { configKey: "TEXT_OPENAI_KEYS", configValue: "sk-text-key" },
      { configKey: "PDF_OPENAI_KEYS", configValue: "sk-pdf-key" },
    ]);
    expect(await used()).toBe("pdf-openai-0");
  });

  it("falls back to text keys, but only of providers that can see", async () => {
    mockConfigs([
      { configKey: "PDF_DEEPSEEK_KEYS", configValue: "sk-blind-pdf" },
      { configKey: "TEXT_GROQ_KEYS", configValue: "gsk_blind" },
      { configKey: "TEXT_MISTRAL_KEYS", configValue: "0123456789abcdef0123456789abcdef" },
    ]);
    expect(await hasPictureProvider()).toBe(true);
    expect(await used()).toBe("text-mistral-0");
  });

  it("says when there is none", async () => {
    mockConfigs([{ configKey: "TEXT_GROQ_KEYS", configValue: "gsk_blind" }]);
    expect(await hasPictureProvider()).toBe(false);
  });
});

describe("retired combined key settings", () => {
  it("ignores TEXT_AI_KEYS even when no per-provider keys are configured", async () => {
    select.mockReset();
    invalidateConfigCache();
    mockConfigs([{ configKey: "TEXT_AI_KEYS", configValue: "gsk_old_groq_key" }]);

    expect(await getTextProviders()).toEqual([]);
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
