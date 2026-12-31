import { describe, expect, it, vi } from "vitest";

const select = vi.hoisted(() => vi.fn());
vi.mock("../../db/index.js", () => ({ db: { select } }));
vi.mock("../assessments/assessments-common.js", () => ({ loadAssessmentForManagement: vi.fn() }));

import { getAssessmentStudents } from "./instructor-analytics.service.js";

/** A query whose every step returns itself and which resolves to `result`. */
function query(result: unknown[]) {
  const chain: Record<string, unknown> = {
    then: (resolve: (rows: unknown[]) => void) => resolve(result),
  };
  for (const step of ["from", "leftJoin", "where", "orderBy", "groupBy"]) chain[step] = () => chain;
  // Drizzle asks a subquery for its SQL while building the outer condition.
  chain.getSQL = () => ({ queryChunks: [] });
  return chain;
}

describe("getAssessmentStudents", () => {
  it("keeps the result of a student who was removed after finishing", async () => {
    const at = new Date("2026-12-01T10:00:00Z");
    select
      .mockReturnValueOnce(
        query([
          { studentId: 1, name: "Ali", email: "ali@a.test", enrollmentId: 4 },
          { studentId: 2, name: "Sana", email: "sana@a.test", enrollmentId: null },
        ])
      )
      .mockReturnValueOnce(query([])) // the subquery for finished attempts
      .mockReturnValueOnce(query([{ id: 9, studentId: 2, status: "completed", score: "8", startedAt: at, completedAt: at }]))
      .mockReturnValueOnce(query([{ attemptId: 9, totalQuestions: 10, totalMarks: 10 }]))
      .mockReturnValueOnce(query([{ attemptId: 9, correctAnswers: 8, pendingGrading: 0 }]));

    const [ali, sana] = await getAssessmentStudents(5, 7, "instructor");
    expect(ali).toMatchObject({ isEnrolled: true, status: null, percentage: null });
    expect(sana).toMatchObject({ isEnrolled: false, status: "completed", percentage: 80 });
  });
});
