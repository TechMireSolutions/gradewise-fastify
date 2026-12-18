import { describe, it, expect, vi, beforeEach } from "vitest";

const select = vi.fn();
vi.mock("../db/index.js", () => ({
  db: { select: (...args: unknown[]) => select(...args) },
  systemConfigs: {},
}));

import {
  callWithRotation,
  getGradingProviders,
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
