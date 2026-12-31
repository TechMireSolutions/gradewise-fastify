import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("BullMQ Assessment Generation Queue", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("when Redis is disabled", () => {
    beforeEach(() => {
      delete process.env["REDIS_URL"];
    });

    it("getAssessmentQueue returns null", async () => {
      const { getAssessmentQueue } = await import("./index.js");
      expect(getAssessmentQueue()).toBeNull();
    });

    it("enqueueAssessmentGeneration returns false", async () => {
      const { enqueueAssessmentGeneration } = await import("./index.js");
      const enqueued = await enqueueAssessmentGeneration({
        attemptId: 1,
        assessmentId: 10,
        studentId: 100,
        language: "en",
      });
      expect(enqueued).toBe(false);
    });

    it("startAssessmentWorker returns null", async () => {
      const { startAssessmentWorker } = await import("./index.js");
      expect(startAssessmentWorker()).toBeNull();
    });
  });

  describe("when Redis is enabled", () => {
    const pingRedis = vi.fn();

    beforeEach(() => {
      pingRedis.mockReset().mockResolvedValue(true);
      vi.doMock("../lib/redis.js", () => ({ isRedisEnabled: () => true, pingRedis }));
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
      vi.doUnmock("../lib/redis.js");
    });

    it("falls back when Redis is down or stops answering", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const add = vi.fn(() => new Promise(() => {}));
      vi.doMock("bullmq", () => ({ Queue: class { add = add; }, Worker: class {}, UnrecoverableError: class extends Error {} }));
      process.env["REDIS_URL"] = "redis://127.0.0.1:6379";
      const { enqueueAssessmentGeneration } = await import("./index.js");
      const job = { attemptId: 1, assessmentId: 1, studentId: 1, language: "en" };

      pingRedis.mockResolvedValueOnce(false);
      expect(await enqueueAssessmentGeneration(job)).toBe(false);
      expect(add).not.toHaveBeenCalled();

      vi.useFakeTimers();
      const result = enqueueAssessmentGeneration(job);
      await vi.advanceTimersByTimeAsync(5_000);
      expect(await result).toBe(false);
      expect(add).toHaveBeenCalledTimes(1);
    });

    it("enqueues jobs to BullMQ queue and creates worker", async () => {
      const mockAdd = vi.fn().mockResolvedValue({ id: "job-123" });
      const mockOn = vi.fn();

      vi.doMock("bullmq", () => {
        return {
          Queue: class {
            add = mockAdd;
          },
          Worker: class {
            on = mockOn;
          },
        };
      });

      process.env["REDIS_URL"] = "redis://127.0.0.1:6379";
      const {
        getAssessmentQueue,
        enqueueAssessmentGeneration,
        startAssessmentWorker,
        ASSESSMENT_GENERATION_QUEUE,
      } = await import("./index.js");

      expect(ASSESSMENT_GENERATION_QUEUE).toBe("assessment-generation");

      const queue = getAssessmentQueue();
      expect(queue).toBeDefined();
      expect(queue).not.toBeNull();

      const enqueued = await enqueueAssessmentGeneration({
        attemptId: 2,
        assessmentId: 20,
        studentId: 200,
        language: "ur",
      });

      expect(enqueued).toBe(true);
      expect(mockAdd).toHaveBeenCalledWith(
        "generate",
        {
          attemptId: 2,
          assessmentId: 20,
          studentId: 200,
          language: "ur",
        },
        expect.objectContaining({
          attempts: 3,
        })
      );

      const worker = startAssessmentWorker();
      expect(worker).toBeDefined();
      expect(worker).not.toBeNull();
      expect(mockOn).toHaveBeenCalledWith("failed", expect.any(Function));
    });

    it("marks attempt abandoned only when retries are exhausted", async () => {
      const mockWhere = vi.fn().mockResolvedValue(undefined);
      const mockSet = vi.fn().mockReturnValue({ where: mockWhere });
      const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
      // Read in turn: the open attempt, then its questions, of which there are none.
      const rows: unknown[][] = [[{ status: "pending" }], [], [{ status: "pending" }], []];
      const mockSelect = () => {
        const step: Record<string, unknown> = {};
        for (const name of ["from", "where", "for", "limit"]) step[name] = () => step;
        step["then"] = (resolve: (found: unknown) => void) => resolve(rows.shift());
        return step;
      };
      const listeners = new Map<string, (...args: unknown[]) => unknown>();

      vi.doMock("../db/index.js", () => ({
        db: { transaction: (run: (trx: unknown) => unknown) => run({ select: mockSelect, update: mockUpdate }) },
        generatedQuestions: { id: "id", attemptId: "attempt_id" },
        assessmentAttempts: { id: "id", status: "status" },
      }));

      vi.doMock("bullmq", () => ({
        UnrecoverableError: class extends Error {},
        Queue: class {
          add = vi.fn();
        },
        Worker: class {
          on = (event: string, fn: (...args: unknown[]) => unknown) => {
            listeners.set(event, fn);
          };
        },
      }));

      process.env["REDIS_URL"] = "redis://127.0.0.1:6379";
      const { startAssessmentWorker } = await import("./index.js");
      startAssessmentWorker();

      const failedHandler = listeners.get("failed");
      expect(failedHandler).toBeDefined();

      // Intermediate retry failure — must NOT mark abandoned
      await failedHandler?.(
        { id: "job-1", data: { attemptId: 42 }, attemptsMade: 1, opts: { attempts: 3 } },
        new Error("Transient error")
      );
      expect(mockUpdate).not.toHaveBeenCalled();

      // Final retry exhausted — MUST mark abandoned
      await failedHandler?.(
        { id: "job-1", data: { attemptId: 42 }, attemptsMade: 3, opts: { attempts: 3 } },
        new Error("Fatal error")
      );
      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockSet).toHaveBeenCalledWith({ status: "abandoned", failureCode: undefined });
      expect(mockWhere).toHaveBeenCalledTimes(1);

      // Nothing to write questions from: trying again cannot help, so it ends at once
      const { UnrecoverableError } = await import("bullmq");
      await failedHandler?.(
        { id: "job-2", data: { attemptId: 43 }, attemptsMade: 1, opts: { attempts: 3 } },
        new UnrecoverableError("NOTHING_TO_WRITE_FROM")
      );
      expect(mockSet).toHaveBeenLastCalledWith({ status: "abandoned", failureCode: "NOTHING_TO_WRITE_FROM" });

      // Someone else wrote the questions: closing the attempt would use up a try
      rows.push([{ status: "pending" }], [{ id: 1 }]);
      await failedHandler?.(
        { id: "job-3", data: { attemptId: 44 }, attemptsMade: 3, opts: { attempts: 3 } },
        new Error("Fatal error")
      );
      expect(mockUpdate).toHaveBeenCalledTimes(2);
    });
  });
});
