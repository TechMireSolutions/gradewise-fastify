import { describe, expect, it } from "vitest";
import type { Institute, InstituteRole } from "../../db/schema.js";
import { decideExamAccess, type ExamAccess } from "./exam-access.js";
import { computeExamResult, rankByClass, type Subject, type SubjectWork } from "./exam-result.js";

const NOW = new Date("2027-01-04T10:00:00Z");
const CLOSED = new Date("2027-01-04T09:00:00Z");
const subject = (id: number, extra: Partial<Subject> = {}): Subject => ({
  id, title: `S${id}`, passPercent: 40, closesAt: CLOSED, maxAttempts: 1, isReady: true, totalMarks: 10, ...extra,
});
const handedIn = (score: number, extra: Partial<SubjectWork> = {}, isGrading = false): SubjectWork => ({
  latest: { score, totalMarks: 10, isGrading, isAwaitingReview: false }, isRunning: false, attemptsUsed: 1, ...extra,
});
const compute = (subjects: Subject[], work: Array<[number, SubjectWork]>) => computeExamResult(subjects, new Map(work), NOW);

describe("computeExamResult", () => {
  it("adds the marks up and needs a pass in every subject", () => {
    const passed = compute([subject(1), subject(2, { totalMarks: 30 })], [[1, handedIn(8)], [2, { ...handedIn(0), latest: { score: 15, totalMarks: 30, isGrading: false, isAwaitingReview: false } }]]);
    expect(passed).toMatchObject({ score: 23, totalMarks: 40, percentage: 57.5, isFinal: true, isPassed: true });
    expect(compute([subject(1), subject(2)], [[1, handedIn(10)], [2, handedIn(3.9)]])).toMatchObject({ percentage: 69.5, isPassed: false });
    expect(compute([subject(1)], [[1, handedIn(4)]]).isPassed).toBe(true);
  });

  it("counts a missed subject as 0, and tells absent from never handed in", () => {
    const result = compute([subject(1), subject(2), subject(3)], [[1, handedIn(9)], [2, { latest: null, isRunning: false, attemptsUsed: 1 }]]);
    expect(result.subjects.map(({ state }) => state)).toEqual(["done", "not_submitted", "absent"]);
    expect(result).toMatchObject({ score: 9, totalMarks: 30, percentage: 30, isFinal: true, isPassed: false });
  });

  it("says so far while a subject is open, running, being graded or not written", () => {
    const open = compute([subject(1), subject(2, { closesAt: null })], [[1, handedIn(9)]]);
    expect(open).toMatchObject({ percentage: 90, isFinal: false, isPassed: null });
    expect(compute([subject(1)], [[1, handedIn(5, {}, true)]])).toMatchObject({ percentage: 50, isFinal: false, isPassed: null });
    expect(compute([subject(1)], [[1, handedIn(9, { isRunning: true })]])).toMatchObject({ percentage: 90, isFinal: false });
    expect(compute([subject(1)], [[1, { latest: null, isRunning: true, attemptsUsed: 1 }]]).subjects[0]?.state).toBe("open");
    expect(compute([subject(1, { isReady: false, totalMarks: 0 })], [])).toMatchObject({ percentage: null, isFinal: false });
  });

  it("shows no marks that a teacher still has to confirm", () => {
    const waiting: SubjectWork = { ...handedIn(0), latest: { score: 9, totalMarks: 10, isGrading: true, isAwaitingReview: true } };
    const result = compute([subject(1), subject(2)], [[1, handedIn(5)], [2, waiting]]);
    expect(result.subjects[1]).toEqual({ id: 2, state: "grading", score: null, totalMarks: null, percentage: null, isPassed: null });
    expect(result).toMatchObject({ score: 5, totalMarks: 10, percentage: 50, isFinal: false, isPassed: null });
  });

  it("gives no verdict without pass marks", () => {
    expect(compute([subject(1, { passPercent: null })], [[1, handedIn(1)]])).toMatchObject({ isFinal: true, isPassed: null });
    expect(compute([], [])).toMatchObject({ percentage: null, isFinal: false, isPassed: null });
  });
});

describe("rankByClass", () => {
  it("shares a rank between equal results and keeps classes apart", () => {
    const list = rankByClass([
      { classId: 1, percentage: 80 }, { classId: 1, percentage: 90 }, { classId: 1, percentage: 80 },
      { classId: 1, percentage: 50 }, { classId: 1, percentage: null }, { classId: null, percentage: 10 },
    ]);
    expect(list.map(({ rank }) => rank)).toEqual([2, 1, 2, 4, null, 1]);
    expect(list[0]).toMatchObject({ rankedCount: 4, classAverage: 75 });
    expect(list[5]).toMatchObject({ rankedCount: 1, classAverage: 10 });
  });
});

describe("who can do what with an exam", () => {
  const place = (role: InstituteRole | null, adminAssessmentAccess: Institute["adminAssessmentAccess"] = "edit") => ({
    role, institute: { adminAssessmentAccess } as Institute,
  });
  const shared = { instituteId: 3, ownerId: null };
  const teachers = { instituteId: 3, ownerId: 2 };
  const privateExam = { instituteId: null, ownerId: 2 };
  it.each<[string, { instituteId: number | null; ownerId: number | null }, string, ReturnType<typeof place> | null, ExamAccess]>([
    ["private: its teacher", privateExam, "instructor", null, "manage"],
    ["private: someone else", { ...privateExam, ownerId: 9 }, "instructor", null, "none"],
    ["shared: a teacher of a subject", shared, "instructor", place("teacher"), "none"],
    ["shared: the owner", shared, "instructor", place("owner"), "manage"],
    ["shared: an admin", shared, "instructor", place("admin"), "manage"],
    ["shared: an admin who may only view", shared, "instructor", place("admin", "view"), "view"],
    ["shared: a student", shared, "instructor", place("student"), "none"],
    ["shared: a site admin", shared, "admin", null, "manage"],
    ["a teacher's own", teachers, "instructor", place("teacher"), "manage"],
    ["a teacher's own after leaving", teachers, "instructor", place(null), "none"],
  ])("%s", (_who, exam, role, access, expected) => {
    expect(decideExamAccess(exam, { id: 2, role }, access)).toBe(expected);
  });
});
