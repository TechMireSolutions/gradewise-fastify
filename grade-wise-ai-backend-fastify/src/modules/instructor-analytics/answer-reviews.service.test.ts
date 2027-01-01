import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn(), transaction: vi.fn() }));
vi.mock("../../db/index.js", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));

import { confirmMarkService } from "./answer-reviews.service.js";

const TEACHER = { id: 2, role: "instructor" };

function query(rows: unknown[]) {
  const chain: Record<string, unknown> = { then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve) };
  for (const step of ["from", "innerJoin", "where", "limit", "for"]) chain[step] = () => chain;
  return chain;
}

function setUp(answer: Record<string, unknown> | null, { studentId = 9, instructorId = 2 } = {}) {
  mocks.select.mockReturnValueOnce(query([{ attempt: { studentId, isStaff: false }, assessment: { instructorId, instituteId: null, isAssigned: false } }]));
  const written: Array<Record<string, unknown>> = [];
  const reads = [[{ status: "completed" }], [{ id: 5 }], answer ? [{ id: 8, ...answer }] : []];
  mocks.transaction.mockImplementation((work: (trx: unknown) => unknown) =>
    work({
      select: () => query(reads.shift() ?? []),
      update: () => ({ set: (values: Record<string, unknown>) => (written.push(values), query([])) }),
    })
  );
  return written;
}

describe("confirmMarkService", () => {
  beforeEach(() => vi.resetAllMocks());

  it("notes who confirmed the mark, and changes nothing else", async () => {
    const written = setUp({ isCorrect: false, reviewedAt: null });
    await confirmMarkService(1, 5, TEACHER);
    expect(written).toEqual([{ reviewedAt: expect.any(Date), reviewedBy: 2 }]);
  });

  it.each([
    ["without a mark", { isCorrect: null, reviewedAt: null }, /no mark yet/],
    ["that a colleague has reviewed", { isCorrect: true, reviewedAt: new Date() }, /reviewed this answer already/],
    ["that does not exist", null, /no mark yet/],
  ])("refuses an answer %s", async (_what, answer, message) => {
    const written = setUp(answer);
    await expect(confirmMarkService(1, 5, TEACHER)).rejects.toThrow(message);
    expect(written).toEqual([]);
  });

  it("refuses other teachers, and everyone's own exam", async () => {
    setUp({ isCorrect: true }, { instructorId: 7 });
    await expect(confirmMarkService(1, 5, TEACHER)).rejects.toMatchObject({ statusCode: 403 });
    setUp({ isCorrect: true }, { studentId: 2 });
    await expect(confirmMarkService(1, 5, TEACHER)).rejects.toThrow(/your own exam/);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
