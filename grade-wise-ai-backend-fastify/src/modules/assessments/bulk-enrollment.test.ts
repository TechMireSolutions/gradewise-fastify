import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ load: vi.fn(), enrollable: vi.fn(), rows: vi.fn(), columns: vi.fn(), values: vi.fn(), remove: vi.fn() }));
vi.mock("../../db/index.js", () => {
  /** Stands in for any query: every step returns it, and waiting for it gives the next rows. */
  const query = () => {
    const step: Record<string, unknown> = { getSQL: () => undefined };
    for (const name of ["from", "innerJoin", "where", "limit", "offset", "orderBy", "for", "returning", "onConflictDoNothing"]) {
      step[name] = () => step;
    }
    step["then"] = (resolve: (rows: unknown) => void) => resolve(mocks.rows());
    return step;
  };
  const db = {
    select: (columns: object) => (mocks.columns(Object.keys(columns)), query()),
    insert: () => ({ values: (data: unknown) => (mocks.values(data), query()) }),
    delete: () => (mocks.remove(), query()),
    transaction: (work: (trx: unknown) => unknown) => work(db),
  };
  return { db };
});
vi.mock("./assessments-common.js", () => ({ loadAssessmentForManagement: mocks.load }));
vi.mock("./enrollable-students.js", () => ({ enrollableStudents: mocks.enrollable }));

import { containsPattern } from "../../utils/search-pattern.js";
import { CandidatesQuerySchema, StudentIdsSchema } from "./assessments.schema.js";
import { getCandidatesService, getSelectableCandidatesService } from "./assessments-candidates.service.js";
import { enrollStudentsService, undoEnrollmentsService } from "./assessments-enrollment.service.js";

const user = { id: 2, role: "instructor" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.load.mockResolvedValue({ id: 1, instituteId: null });
  mocks.rows.mockReturnValue([]);
});

describe("choosing students", () => {
  it("is closed to anyone who cannot manage the assessment", async () => {
    mocks.load.mockRejectedValue(new ForbiddenError());
    const attempts = [
      getCandidatesService(1, CandidatesQuerySchema.parse({}), user),
      getSelectableCandidatesService(1, {}, user),
      enrollStudentsService(1, { studentIds: [5] }, user),
      undoEnrollmentsService(1, [5], user.id, user.role),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.columns).not.toHaveBeenCalled();
    expect(mocks.values).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("does not reveal who is in someone else's assessment", async () => {
    mocks.load.mockImplementation(async (id: number) => {
      if (id === 9) throw new ForbiddenError();
      return { id, instituteId: null };
    });
    const query = CandidatesQuerySchema.parse({ fromAssessmentId: "9" });
    await expect(getCandidatesService(1, query, user)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getSelectableCandidatesService(1, query, user)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns only what the list shows", async () => {
    await getCandidatesService(1, CandidatesQuerySchema.parse({}), user);
    expect(mocks.columns).toHaveBeenCalledWith(["id", "name", "email", "signInName", "createdAt", "source", "isEnrolled"]);
  });

  it("refuses to select more students than one request can enroll", async () => {
    mocks.rows.mockReturnValue(Array.from({ length: 1001 }, (_, id) => ({ id })));
    await expect(getSelectableCandidatesService(1, {}, user)).rejects.toMatchObject({ code: "TOO_MANY_MATCHES" });
  });

  it("starts with students not enrolled yet and limits the page size", () => {
    expect(CandidatesQuerySchema.parse({})).toMatchObject({ status: "not_enrolled", sort: "newest", page: 1, limit: 25 });
    expect(CandidatesQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
  });

  it("searches for % and _ as ordinary characters", () => {
    expect(containsPattern(" 100%_a\\ ")).toBe("%100\\%\\_a\\\\%");
  });
});

describe("enrolling many students", () => {
  it("counts the added, the already enrolled and those that may not be enrolled", async () => {
    mocks.rows.mockReturnValueOnce([{ id: 5 }, { id: 6 }]).mockReturnValueOnce([{ studentId: 5 }]);
    const result = await enrollStudentsService(1, { studentIds: [5, 6, 6, 7] }, user);
    expect(mocks.values).toHaveBeenCalledWith([
      { assessmentId: 1, studentId: 5 },
      { assessmentId: 1, studentId: 6 },
    ]);
    expect(result).toEqual({ enrolledIds: [5], alreadyEnrolled: 1, unavailable: 1 });
  });

  it("saves nothing when none of the ids may be enrolled", async () => {
    const result = await enrollStudentsService(1, { studentIds: [7] }, user);
    expect(mocks.values).not.toHaveBeenCalled();
    expect(result).toEqual({ enrolledIds: [], alreadyEnrolled: 0, unavailable: 1 });
  });

  it("notes the class each student of an institute is in, the chosen one first", async () => {
    mocks.load.mockResolvedValue({ id: 1, instituteId: 3 });
    mocks.rows
      .mockReturnValueOnce([{ id: 5 }, { id: 6 }, { id: 7 }])
      // Oldest first. Student 5 is also in class 21, which is newer than the chosen one.
      .mockReturnValueOnce([
        { studentId: 5, classId: 20 },
        { studentId: 6, classId: 10 },
        { studentId: 5, classId: 21 },
        { studentId: 6, classId: 22 },
      ]);
    await enrollStudentsService(1, { studentIds: [5, 6, 7], classId: 20 }, user);
    expect(mocks.values).toHaveBeenCalledWith([
      { assessmentId: 1, studentId: 5, classId: 20 },
      { assessmentId: 1, studentId: 6, classId: 22 },
      { assessmentId: 1, studentId: 7, classId: undefined },
    ]);
  });

  it("reports who stayed because they started the exam", async () => {
    mocks.rows.mockReturnValueOnce([{ studentId: 5 }]).mockReturnValueOnce([{ studentId: 6 }]);
    expect(await undoEnrollmentsService(1, [5, 6], user.id, user.role)).toEqual({ removed: 1, keptStarted: 1 });
  });

  it("takes between 1 and 1000 students", () => {
    expect(StudentIdsSchema.safeParse({ studentIds: [] }).success).toBe(false);
    expect(StudentIdsSchema.safeParse({ studentIds: Array(1001).fill(1) }).success).toBe(false);
  });
});
