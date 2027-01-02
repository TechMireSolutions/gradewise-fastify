import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ hasRedis: true, isAsync: true, unread: vi.fn(), read: vi.fn(), added: vi.fn(), runners: new Map<string, (job: unknown) => Promise<unknown>>() }));
vi.mock("bullmq", () => ({
  Queue: class {
    constructor(private readonly name: string) {}
    addBulk = async (jobs: unknown) => mocks.added(this.name, jobs);
    upsertJobScheduler = async () => undefined;
    close = async () => undefined;
  },
  Worker: class {
    constructor(name: string, run: (job: unknown) => Promise<unknown>) {
      mocks.runners.set(name, run);
    }
    on = () => this;
    close = async () => undefined;
  },
}));
vi.mock("../lib/redis.js", () => ({ isRedisEnabled: () => mocks.hasRedis }));
vi.mock("../config/env.js", () => ({ isAsyncJobsRequested: () => mocks.isAsync }));
vi.mock("./shared.js", () => ({ getQueueConnection: () => ({ url: "redis://test" }), wasAdded: async (adding: Promise<unknown>) => (await adding, true) }));
vi.mock("../modules/assessments/source-reading.service.js", () => ({ findUnreadSources: mocks.unread, readSource: mocks.read }));

import { startReadingSources, startSourceWorkers } from "./source-reading.js";

const page = { id: 1, readCount: 0, kind: null };
const voice = { id: 2, readCount: 3, kind: "recording" };

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(mocks, { hasRedis: true, isAsync: true });
  mocks.unread.mockResolvedValue([page, voice]);
  mocks.read.mockResolvedValue("done");
});

describe("startReadingSources", () => {
  it("queues recordings apart, with one job for each reading", async () => {
    await startReadingSources(7);
    expect(mocks.added.mock.calls.map(([name, jobs]) => [name, jobs[0].opts.jobId])).toEqual([
      ["source-reading", "source-1-0"],
      ["source-recordings", "source-2-3"],
    ]);
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("reads here without a worker, and never the same source twice at once", async () => {
    mocks.isAsync = false;
    mocks.unread.mockResolvedValue([page]);
    let finish = () => {};
    mocks.read.mockReturnValue(new Promise((resolve) => (finish = () => resolve("done"))));
    await startReadingSources(7);
    await startReadingSources(7);
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.read).toHaveBeenCalledWith(1, { mayReadRecordings: true, isLastTry: true });
    finish();
  });

  it("never lets a save fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.unread.mockRejectedValue(new Error("down"));
    await expect(startReadingSources(7)).resolves.toBeUndefined();
  });
});

describe("startSourceWorkers", () => {
  const run = (queue: string, data: object, attemptsMade = 0) => mocks.runners.get(queue)?.({ data, attemptsMade, opts: { attempts: 3 } });

  it("finds forgotten sources", async () => {
    startSourceWorkers();
    // BullMQ gives a job without data an empty object.
    await run("source-reading", {});
    expect(mocks.unread).toHaveBeenCalledWith();
    expect(mocks.added).toHaveBeenCalledTimes(2);
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("hands a recording over to its own queue", async () => {
    startSourceWorkers();
    mocks.read.mockResolvedValue("later");
    await run("source-reading", { sourceId: 2, readCount: 3 });
    expect(mocks.read).toHaveBeenCalledWith(2, { mayReadRecordings: false, isLastTry: false });
    expect(mocks.added.mock.calls[0]?.[0]).toBe("source-recordings");
    mocks.read.mockResolvedValue("done");
    await run("source-recordings", { sourceId: 2, readCount: 3 }, 2);
    expect(mocks.read).toHaveBeenLastCalledWith(2, { mayReadRecordings: true, isLastTry: true });
  });
});
