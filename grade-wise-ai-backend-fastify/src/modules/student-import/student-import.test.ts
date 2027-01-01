import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));
import { ForbiddenError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  rows: vi.fn(),
  values: vi.fn(),
  set: vi.fn(),
  transaction: vi.fn(),
  queueInvitations: vi.fn(),
}));
vi.mock("../../db/index.js", () => {
  /** Stands in for any query: every step returns it, and waiting for it gives the next rows. */
  const query = () => {
    const step: Record<string, unknown> = {};
    for (const name of ["from", "where", "for", "returning", "onConflictDoNothing"]) step[name] = () => step;
    step["then"] = (resolve: (rows: unknown) => void) => resolve(mocks.rows());
    return step;
  };
  const db = {
    select: query,
    insert: () => ({ values: (data: unknown) => (mocks.values(data), query()) }),
    update: () => ({ set: (data: unknown) => (mocks.set(data), query()) }),
    transaction: (work: (trx: unknown) => unknown) => (mocks.transaction(), work(db)),
  };
  return { db };
});
vi.mock("../assessments/assessments-common.js", () => ({ loadAssessmentForManagement: mocks.load }));
vi.mock("../../queue/invitations.js", () => ({ queueInvitations: mocks.queueInvitations }));

import { CheckStudentsSchema, ImportStudentsSchema } from "./student-import.schema.js";
import { matchByRollNumber } from "./account-matching.js";
import { checkStudentsService, importStudentsService, reissueSignInService } from "./student-import.service.js";

const teacher = { id: 2, role: "instructor" };
const ali = { name: "Ali Khan", email: "ali@example.test" };
const PASSWORD_SHAPE = /^[A-HJ-NP-Za-hj-km-np-z2-9]{4}(-[A-HJ-NP-Za-hj-km-np-z2-9]{4}){2}$/;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rows.mockReturnValue([]);
  mocks.queueInvitations.mockResolvedValue({ later: 0 });
});

/** Rows for one new student: first lookup, lock, second lookup, count, created, accounts. */
function mockOneNewStudent(created = 0) {
  mocks.rows
    .mockReturnValueOnce([])
    .mockReturnValueOnce([])
    .mockReturnValueOnce([])
    .mockReturnValueOnce([{ created }])
    .mockReturnValueOnce([{ id: 9, ...ali }])
    .mockReturnValueOnce([{ id: 9, email: ali.email, role: "student" }]);
}

describe("the list sent for import", () => {
  it("tidies names and addresses", () => {
    const parsed = ImportStudentsSchema.parse({
      students: [{ name: "  Ali   Khan ", email: " ALI@Example.test " }],
      signInMethod: "invite",
    });
    expect(parsed.students).toEqual([ali]);
  });

  it.each([
    ["the same address twice", [ali, { name: "Other", email: "ALI@example.test" }]],
    ["an invalid address", [{ name: "Ali Khan", email: "ali@" }]],
    ["no name", [{ name: " ", email: ali.email }]],
    ["an empty list", []],
    ["more than 500 students", Array.from({ length: 501 }, (_, i) => ({ name: "Student", email: `s${i}@example.test` }))],
  ])("refuses %s", (_name, students) => {
    expect(ImportStudentsSchema.safeParse({ students, signInMethod: "invite" }).success).toBe(false);
  });

  it("limits a check to 500 students", () => {
    expect(CheckStudentsSchema.safeParse({ students: Array(501).fill(ali) }).success).toBe(false);
  });
});

describe("importing students", () => {
  it("tells new, existing and staff addresses apart", async () => {
    mocks.rows.mockReturnValue([
      { id: 3, email: "old@example.test", role: "student" },
      { id: 4, email: "staff@example.test", role: "instructor" },
    ]);
    const students = ["old@example.test", "staff@example.test", ali.email].map((email) => ({ name: "Ali Khan", email }));
    expect(await checkStudentsService({ students }, teacher)).toEqual(["existing", "unavailable", "new"]);
  });

  it("stores only a hash of a temporary password and does not trust the address yet", async () => {
    mockOneNewStudent();
    const result = await importStudentsService({ students: [ali], signInMethod: "temporary_password" }, teacher);
    const [credential] = result.credentials;
    expect(credential?.password).toMatch(PASSWORD_SHAPE);
    const [stored] = mocks.values.mock.calls[0]?.[0] ?? [];
    expect(stored).toMatchObject({ role: "student", verified: false, createdBy: 2 });
    expect(stored.password).toMatch(/^\$2/);
    expect(JSON.stringify(stored)).not.toContain(credential?.password);
    expect(mocks.queueInvitations).not.toHaveBeenCalled();
  });

  it("invites students without giving them a password", async () => {
    mockOneNewStudent();
    const result = await importStudentsService({ students: [ali], signInMethod: "invite" }, teacher);
    expect(mocks.values.mock.calls[0]?.[0][0].password).toBeNull();
    expect(mocks.queueInvitations).toHaveBeenCalledWith([9]);
    expect(result.credentials).toEqual([]);
  });

  it("never changes an account that already exists", async () => {
    mocks.rows.mockReturnValue([{ id: 9, email: ali.email, role: "student" }]);
    const result = await importStudentsService({ students: [ali], signInMethod: "temporary_password" }, teacher);
    expect(mocks.values).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
    expect(result).toMatchObject({ created: 0, existing: [ali.email], credentials: [] });
  });

  it("stops at 1000 new accounts a day", async () => {
    mockOneNewStudent(1000);
    const attempt = importStudentsService({ students: [ali], signInMethod: "invite" }, teacher);
    await expect(attempt).rejects.toMatchObject({ code: "DAILY_LIMIT" });
    expect(mocks.values).not.toHaveBeenCalled();
    expect(mocks.queueInvitations).not.toHaveBeenCalled();
  });

  it("adds no private accounts to an institute's assessment", async () => {
    mocks.load.mockResolvedValue({ id: 7, instituteId: 3 });
    const attempt = importStudentsService({ students: [ali], signInMethod: "invite", assessmentId: 7 }, teacher);
    await expect(attempt).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("refuses the same roll number twice, and an institute together with an assessment", () => {
    const sana = { name: "Sana", email: "sana@example.test" };
    const accepts = (extra: object) => ImportStudentsSchema.safeParse({ signInMethod: "invite", students: [ali], ...extra }).success;
    expect(accepts({ students: [{ ...ali, rollNumber: "a1" }, { ...sana, rollNumber: "A1" }] })).toBe(false);
    expect(accepts({ students: [ali, sana], instituteId: 3 })).toBe(true);
    expect(accepts({ instituteId: 3, assessmentId: 7 })).toBe(false);
  });

  it("saves nothing for someone else's assessment", async () => {
    mocks.load.mockRejectedValue(new ForbiddenError());
    const attempt = importStudentsService({ students: [ali], signInMethod: "invite", assessmentId: 7 }, teacher);
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

describe("students without email", () => {
  const sana = { name: "Sana Ali", rollNumber: "1042" };
  const holder = { userId: 5, name: "Sana Ali", role: "student" as const, leftAt: null };

  it("needs an institute and a roll number", () => {
    const accepts = (extra: object) => ImportStudentsSchema.safeParse({ signInMethod: "invite", students: [sana], ...extra }).success;
    expect(accepts({ instituteId: 3 })).toBe(true);
    expect(accepts({})).toBe(false);
    expect(accepts({ instituteId: 3, students: [{ name: "Sana Ali" }] })).toBe(false);
    expect(CheckStudentsSchema.safeParse({ students: [sana] }).success).toBe(false);
  });

  it("finds a student again by roll number and name", () => {
    expect(matchByRollNumber("Sana Ali", undefined).status).toBe("new");
    expect(matchByRollNumber("sana  ali", holder)).toEqual({ status: "existing", userId: 5 });
    expect(matchByRollNumber("Sana Ali", { ...holder, leftAt: new Date() }).status).toBe("existing");
  });

  it("never gives a new student the account of whoever had the roll number before", () => {
    expect(matchByRollNumber("Omar", { ...holder, leftAt: new Date() })).toEqual({ status: "new", userId: null });
    expect(matchByRollNumber("Omar", holder).status).toBe("unavailable");
    expect(matchByRollNumber("Sana Ali", { ...holder, role: "teacher" }).status).toBe("unavailable");
  });

  it("gets a password and not an email, even when links were chosen", async () => {
    mocks.rows.mockReturnValue([{ id: 9, name: "Sana Ali", email: null, signInName: "CITY-1042" }]);
    const result = await reissueSignInService({ studentIds: [9], signInMethod: "invite" }, teacher);
    expect(result).toMatchObject({ invited: 0, credentials: [{ signInName: "CITY-1042" }] });
    expect(result.credentials[0]?.password).toMatch(PASSWORD_SHAPE);
    expect(mocks.queueInvitations).not.toHaveBeenCalled();
  });
});

describe("giving a new way to sign in", () => {
  it("returns passwords only for the accounts it changed", async () => {
    const students = [9, 10].map((id) => ({ id, ...ali, signInName: ali.email }));
    mocks.rows.mockReturnValueOnce(students).mockReturnValueOnce([{ id: 9 }]).mockReturnValueOnce([]);
    const result = await reissueSignInService({ studentIds: [9, 10, 10], signInMethod: "temporary_password" }, teacher);
    expect(result).toMatchObject({ updated: 1, skipped: 1, credentials: [{ name: ali.name, signInName: ali.email }] });
  });

  it("ends the old link or password", async () => {
    mocks.rows.mockReturnValue([{ id: 9, ...ali, signInName: ali.email }]);
    await reissueSignInService({ studentIds: [9], signInMethod: "invite" }, teacher);
    expect(mocks.set).toHaveBeenCalledWith(
      expect.objectContaining({ password: null, resetToken: null, temporaryPasswordExpires: null, inviteSentAt: null })
    );
    expect(mocks.queueInvitations).toHaveBeenCalledWith([9]);
  });
});
