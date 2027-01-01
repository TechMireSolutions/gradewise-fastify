import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn(), getAttemptReport: vi.fn(), loadMarkChanges: vi.fn(async () => new Map<number, unknown[]>()) }));

vi.mock("../../db/index.js", async () => {
  const schema = await import("../../db/schema.js");
  return { ...schema, db: { select: mocks.select } };
});

vi.mock("../analytics/mark-changes.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../analytics/mark-changes.js")>()),
  loadMarkChanges: mocks.loadMarkChanges,
}));
vi.mock("../analytics/attempt-report.service.js", () => ({ getAttemptReport: mocks.getAttemptReport }));

import { getSubmissionDetailsService } from "./student-submissions.service.js";

function attemptChain(attempt: Record<string, unknown>) {
  const chain = {
    from: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve([attempt])),
  };
  return chain;
}

function questionChain(questions: Array<Record<string, unknown>>) {
  const chain = {
    from: vi.fn(() => chain),
    where: vi.fn(() => chain),
    orderBy: vi.fn(() => Promise.resolve(questions)),
  };
  return chain;
}

function answerChain(answers: Array<Record<string, unknown>>) {
  const chain = {
    from: vi.fn(() => chain),
    where: vi.fn(() => Promise.resolve(answers)),
  };
  return chain;
}

const question = {
  id: 501,
  questionText: "Explain snapshot isolation.",
  questionType: "short_answer",
  options: null,
  correctAnswer: "A consistent snapshot per transaction.",
  rubricPoints: ["Mentions snapshot (2 pts)", "Explains the trade-off (2 pts)"],
  positiveMarks: "4.00",
  negativeMarks: "0.25",
  rubricBreakdown: null,
};

const answer = {
  questionId: 501,
  studentAnswer: "A transaction sees a snapshot.",
  isCorrect: false,
  score: "2.00",
  rubricBreakdown: {
    awardedScore: 2,
    maxScore: 4,
    criteria: [],
    feedback: "Good start.",
  },
};

describe("getSubmissionDetailsService — student visibility", () => {
  beforeEach(() => {
    mocks.select.mockReset();
  });

  it("hides correctAnswer, rubricPoints and rubricBreakdown from a student while the attempt is pending", async () => {
    mocks.select
      .mockReturnValueOnce(
        attemptChain({ id: 99, assessmentId: 7, studentId: 1, status: "pending", score: "0" })
      )
      .mockReturnValueOnce(questionChain([question]))
      .mockReturnValueOnce(answerChain([answer]));

    const result = await getSubmissionDetailsService(1, 99, "student");
    const reviewed = result.results[0] as Record<string, unknown>;

    expect(result.report).toBeNull();
    expect(reviewed).not.toHaveProperty("correctAnswer");
    expect(reviewed).not.toHaveProperty("referenceAnswer");
    expect(reviewed).not.toHaveProperty("rubricPoints");
    expect(reviewed).not.toHaveProperty("rubricBreakdown");
    expect(reviewed).toMatchObject({
      questionId: 501,
      questionText: "Explain snapshot isolation.",
      studentAnswer: "A transaction sees a snapshot.",
    });
  });

  it("does not reveal matching pairs through a pending attempt", async () => {
    const matching = {
      ...question,
      questionType: "matching",
      options: [JSON.stringify({ leftItems: ["a", "b"], rightItems: ["z", "y"] })],
    };
    mocks.select
      .mockReturnValueOnce(attemptChain({ id: 99, assessmentId: 7, studentId: 1, status: "pending" }))
      .mockReturnValueOnce(questionChain([matching]))
      .mockReturnValueOnce(answerChain([]));

    const result = await getSubmissionDetailsService(1, 99, "student");
    expect(JSON.parse(result.results[0]!.options![0]!).rightItems).toEqual(["y", "z"]);
  });

  it("shows rubric material to a student after the attempt is completed", async () => {
    mocks.select
      .mockReturnValueOnce(
        attemptChain({ id: 99, assessmentId: 7, studentId: 1, status: "completed", score: "2.00" })
      )
      .mockReturnValueOnce(attemptChain({ isVisible: true }))
      .mockReturnValueOnce(questionChain([question]))
      .mockReturnValueOnce(answerChain([answer]));
    const change = { score: "2.00", previousScore: "1.00", reason: "Good example", changedAt: new Date(), changedBy: "Sara Khan" };
    mocks.loadMarkChanges.mockResolvedValueOnce(new Map([[501, [change]]]));

    const result = await getSubmissionDetailsService(1, 99, "student");
    const reviewed = result.results[0] as Record<string, unknown>;

    // Never the old mark, nor who changed it.
    expect(reviewed["teacherMark"]).toEqual({ reason: "Good example" });
    expect(reviewed["correctAnswer"]).toBe("A consistent snapshot per transaction.");
    expect(reviewed["rubricPoints"]).toEqual(question.rubricPoints);
    expect(reviewed["rubricBreakdown"]).toEqual(answer.rubricBreakdown);
    // Students never get the class figures.
    expect(mocks.getAttemptReport).toHaveBeenCalledWith(expect.objectContaining({ id: 99 }), expect.any(Array), { withComparison: false });
  });

  it("shows nothing of a completed attempt while the exam keeps its results back", async () => {
    mocks.select
      .mockReturnValueOnce(attemptChain({ id: 99, assessmentId: 7, studentId: 1, status: "completed", score: "2.00" }))
      .mockReturnValueOnce(attemptChain({ isVisible: false }));
    await expect(getSubmissionDetailsService(1, 99, "student")).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("getSubmissionDetailsService — higher roles", () => {
  beforeEach(() => mocks.select.mockReset());

  const open = (studentId: number, ...assessment: unknown[]) => {
    mocks.select.mockReturnValueOnce(
      attemptChain({ id: 99, assessmentId: 7, studentId, status: "pending", score: "0" })
    );
    for (const row of assessment) mocks.select.mockReturnValueOnce(attemptChain(row as Record<string, unknown>));
    mocks.select.mockReturnValueOnce(questionChain([question])).mockReturnValueOnce(answerChain([]));
  };

  it.each(["instructor", "admin", "super_admin"])(
    "hides the answers of their own open attempt from: %s",
    async (role) => {
      open(3);
      const [reviewed] = (await getSubmissionDetailsService(3, 99, role)).results;
      expect(reviewed).toMatchObject({ questionId: 501 });
      expect(reviewed).not.toHaveProperty("correctAnswer");
      expect(reviewed).not.toHaveProperty("rubricPoints");
    }
  );

  it("shows a student's answers to the instructor of the exam and to admins", async () => {
    open(1, { instructorId: 3 });
    expect((await getSubmissionDetailsService(3, 99, "instructor")).results[0]).toHaveProperty("correctAnswer");
    open(1, { instructorId: 3 });
    expect((await getSubmissionDetailsService(4, 99, "admin")).results[0]).toHaveProperty("correctAnswer");
  });

  it("refuses other students and other instructors", async () => {
    open(1);
    await expect(getSubmissionDetailsService(2, 99, "student")).rejects.toMatchObject({ statusCode: 403 });
    mocks.select.mockReset();
    open(1, { instructorId: 8 });
    await expect(getSubmissionDetailsService(3, 99, "instructor")).rejects.toMatchObject({ statusCode: 403 });
  });
});
