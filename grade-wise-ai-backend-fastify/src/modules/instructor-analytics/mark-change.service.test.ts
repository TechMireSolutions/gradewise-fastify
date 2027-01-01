import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn(), transaction: vi.fn(), findInstituteAccess: vi.fn() }));
vi.mock("../../db/index.js", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("../institutes/institute-access.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../institutes/institute-access.js")>()),
  findInstituteAccess: mocks.findInstituteAccess,
}));

import { ChangeMarkSchema } from "./instructor-analytics.schema.js";
import { changeMarkService } from "./mark-change.service.js";

const TEACHER = { id: 2, role: "instructor" };
const question = { id: 5, questionType: "short_answer", marking: null, positiveMarks: "2.00" };
const before = { id: 8, score: "0.50", isCorrect: false, rubricBreakdown: { awardedScore: 0.5, maxScore: 2, criteria: [], feedback: "Why?" } };

function query(rows: unknown[]) {
  const chain: Record<string, unknown> = { then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve) };
  for (const step of ["from", "innerJoin", "where", "limit", "for"]) chain[step] = () => chain;
  return chain;
}

/** Answers the reads in order and collects what is written. */
function setUp({ attempt = {}, assessment = {}, status = "completed", answer = [before] as unknown[] } = {}) {
  mocks.select.mockReturnValueOnce(
    query([{ attempt: { studentId: 9, isStaff: false, ...attempt }, assessment: { instructorId: 2, instituteId: null, isAssigned: false, ...assessment } }])
  );
  const written: Array<Record<string, unknown>> = [];
  const reads = [[{ status }], [question], answer, [{ score: "6.50" }]];
  const write = (values: Record<string, unknown>) => {
    written.push(values);
    return Object.assign(query([]), { onConflictDoUpdate: () => ({ returning: async () => [{ id: 8 }] }) });
  };
  mocks.transaction.mockImplementation((work: (trx: unknown) => unknown) =>
    work({ select: () => query(reads.shift() ?? []), insert: () => ({ values: write }), update: () => ({ set: write }) })
  );
  return written;
}

describe("changeMarkService", () => {
  beforeEach(() => vi.resetAllMocks());

  it("saves the mark, the new total and the grade it replaces", async () => {
    const written = setUp();
    const result = await changeMarkService(1, 5, { score: 1.5, reason: "Good example" }, TEACHER);
    expect(result).toMatchObject({ score: 1.5, attemptScore: 6.5 });
    expect(written[0]).toMatchObject({ attemptId: 1, questionId: 5, score: "1.5", isCorrect: false, rubricBreakdown: { awardedScore: 1.5 } });
    expect(written[1]).toEqual({
      answerId: 8, changedBy: 2, score: "1.5", reason: "Good example",
      previousScore: "0.50", previousIsCorrect: false, previousBreakdown: before.rubricBreakdown,
    });
    expect(written[2]).toEqual({ score: "6.50" });
  });

  it("marks a question that was left out", async () => {
    const written = setUp({ answer: [] });
    await changeMarkService(1, 5, { score: 1 }, TEACHER);
    expect(written[1]).toMatchObject({ previousScore: null, previousIsCorrect: null, reason: null });
  });

  it("waits until the exam is handed in", async () => {
    const written = setUp({ status: "pending" });
    await expect(changeMarkService(1, 5, { score: 1 }, TEACHER)).rejects.toMatchObject({ statusCode: 409 });
    expect(written).toEqual([]);
  });

  it("refuses other teachers, and everyone's own exam", async () => {
    setUp({ assessment: { instructorId: 7 } });
    await expect(changeMarkService(1, 5, { score: 1 }, TEACHER)).rejects.toMatchObject({ statusCode: 403 });
    setUp({ attempt: { studentId: 2 } });
    await expect(changeMarkService(1, 5, { score: 1 }, TEACHER)).rejects.toThrow(/your own exam/);
    expect(mocks.transaction).not.toHaveBeenCalled();
    setUp({ attempt: { studentId: 2, isStaff: true } });
    await expect(changeMarkService(1, 5, { score: 1 }, TEACHER)).resolves.toBeDefined();
  });

  it.each([
    ["a teacher of an assigned subject", "teacher", { teachersCanChangeMarks: true }, null],
    ["a teacher where only managers may", "teacher", { teachersCanChangeMarks: false }, /only its owner and admins/],
    ["an admin who may only view", "admin", { adminAssessmentAccess: "view" }, /not change it/],
  ])("in an institute: %s", async (_who, role, institute, refusal) => {
    const isTeacher = role === "teacher";
    setUp({ assessment: { instructorId: isTeacher ? 2 : 7, instituteId: 3, isAssigned: true } });
    mocks.findInstituteAccess.mockResolvedValue({ role, institute, isSiteAdmin: false });
    const change = changeMarkService(1, 5, { score: 1 }, TEACHER);
    await (refusal ? expect(change).rejects.toThrow(refusal) : expect(change).resolves.toBeDefined());
  });
});

it("accepts one mark or the marks of the criteria, never both", () => {
  const isValid = (body: unknown) => ChangeMarkSchema.safeParse(body).success;
  expect([{ score: 1.25 }, { criteria: [0, 1] }, { score: 0, reason: "x" }].map(isValid)).toEqual([true, true, true]);
  expect([{}, { score: 1, criteria: [1] }, { score: -1 }, { score: 1.234 }, { criteria: [] }].some(isValid)).toBe(false);
});
