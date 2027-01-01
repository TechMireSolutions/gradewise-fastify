import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../modules/config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));

type Processor = (job: unknown, token?: string) => Promise<void>;
const mocks = vi.hoisted(() => ({
  addBulk: vi.fn(),
  counts: vi.fn(),
  send: vi.fn(),
  incr: vi.fn(),
  get: vi.fn(),
  process: null as unknown,
}));
vi.mock("bullmq", () => ({
  DelayedError: class extends Error {},
  Queue: class {
    addBulk = mocks.addBulk;
    getJobCountByTypes = mocks.counts;
  },
  Worker: class {
    on = vi.fn();
    constructor(_name: string, processor: unknown) {
      mocks.process = processor;
    }
  },
}));
vi.mock("../lib/redis.js", () => ({
  isRedisEnabled: () => Boolean(process.env["REDIS_URL"]),
  pingRedis: async () => true,
  getRedis: () => (process.env["REDIS_URL"] ? { incr: mocks.incr, expire: vi.fn(), get: mocks.get } : null),
}));
vi.mock("../modules/student-import/invitations.service.js", () => ({ sendInvitation: mocks.send }));

import { DelayedError } from "bullmq";
import { queueInvitations, startInvitationWorker } from "./invitations.js";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.addBulk.mockResolvedValue([]);
  mocks.send.mockResolvedValue(undefined);
  vi.stubEnv("INVITE_DAILY_LIMIT", "3");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("with a queue", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:6379");
    vi.stubEnv("USE_ASYNC_JOBS", "true");
  });

  it("queues only ids, once per student, and says how many must wait", async () => {
    mocks.get.mockResolvedValue("1");
    mocks.counts.mockResolvedValue(4);
    expect(await queueInvitations([5, 6, 7, 8])).toEqual({ later: 2 });
    const [jobs] = mocks.addBulk.mock.calls[0] ?? [];
    expect(jobs[0]).toMatchObject({ data: { studentId: 5 }, opts: { jobId: "invite-5" } });
    expect(Object.keys(jobs[0].data)).toEqual(["studentId"]);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("moves an invitation to the next day once today's are used up", async () => {
    startInvitationWorker();
    const run = mocks.process as Processor;
    const job = { data: { studentId: 5 }, moveToDelayed: vi.fn() };

    mocks.incr.mockResolvedValue(3);
    await run(job, "token");
    expect(mocks.send).toHaveBeenCalledTimes(1);

    mocks.incr.mockResolvedValue(4);
    await expect(run(job, "token")).rejects.toBeInstanceOf(DelayedError);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    const [until] = job.moveToDelayed.mock.calls[0] ?? [];
    expect(until).toBeGreaterThan(Date.now());
    expect(new Date(until).getUTCHours()).toBe(0);
  });

  it("lets a failed email be tried again", async () => {
    startInvitationWorker();
    mocks.incr.mockResolvedValue(1);
    mocks.send.mockRejectedValue(new Error("SMTP unavailable"));
    await expect((mocks.process as Processor)({ data: { studentId: 5 } })).rejects.toThrow("SMTP unavailable");
  });
});

describe("without a queue", () => {
  it("sends in the background, carries on after a failure and stops at the daily limit", async () => {
    vi.stubEnv("REDIS_URL", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.send.mockRejectedValueOnce(new Error("SMTP unavailable"));
    expect(await queueInvitations([1, 2, 3, 4])).toEqual({ later: 1 });
    await vi.waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(3));
    expect(mocks.send).not.toHaveBeenCalledWith(4);
  });
});
