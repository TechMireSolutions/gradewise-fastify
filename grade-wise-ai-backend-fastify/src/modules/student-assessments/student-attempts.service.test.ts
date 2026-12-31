import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  assessmentAttempts,
  assessments,
  enrollments,
  generatedQuestions,
  studentAnswers,
} from "../../db/schema.js";

const mocks = vi.hoisted(() => ({
  db: {} as Record<string, unknown>,
  generate: vi.fn(),
  generateContent: vi.fn(),
  isVisible: true,
}));
vi.mock("../../db/index.js", async () => ({
  ...(await import("../../db/schema.js")),
  db: mocks.db,
}));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.generateContent }));
vi.mock("../../queue/index.js", () => ({ enqueueAssessmentGeneration: vi.fn() }));
vi.mock("../config/byok.service.js", () => ({
  enforceStudentByokPolicy: async () => undefined,
  getInstructorEphemeralProvider: async () => undefined,
}));
vi.mock("./generation.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./generation.js")>()),
  generateQuestionsForAttempt: mocks.generate,
}));

import { startAssessmentService } from "./student-attempts.service.js";
import { submitAssessmentService } from "./student-submit.service.js";

type Row = Record<string, unknown>;

/** Rows each table returns; a list of lists is consumed one query at a time. */
let tables: Map<unknown, Row[][]>;
let inserts: Array<{ table: unknown; values: Row | Row[] }>;
let updates: Array<{ table: unknown; values: Row }>;

function select() {
  let rows: Row[] = [];
  const chain: Record<string, unknown> = {
    from: (table: unknown) => {
      const queue = tables.get(table) ?? [];
      rows = (queue.length > 1 ? queue.shift() : queue[0]) ?? [];
      return chain;
    },
    then: (resolve: (value: Row[]) => unknown) => Promise.resolve(rows).then(resolve),
  };
  for (const method of ["where", "limit", "for", "orderBy", "innerJoin", "leftJoin"]) chain[method] = () => chain;
  return chain;
}

Object.assign(mocks.db, {
  select,
  insert: (table: unknown) => ({
    values: (values: Row | Row[]) => {
      inserts.push({ table, values });
      return Object.assign(Promise.resolve(), { returning: async () => [{ id: 50, ...(values as Row) }] });
    },
  }),
  update: (table: unknown) => ({
    set: (values: Row) => ({
      where: () => {
        updates.push({ table, values });
        return Object.assign(Promise.resolve(), { returning: async () => [{ isVisible: mocks.isVisible }] });
      },
    }),
  }),
  transaction: (run: (trx: unknown) => unknown) => run(mocks.db),
});

const question = (id: number, extra: Row = {}): Row => ({
  id,
  attemptId: 50,
  questionOrder: id,
  questionType: "multiple_choice",
  questionText: `Q${id}?`,
  options: ["Yes", "No"],
  correctAnswer: "Yes",
  positiveMarks: "1.00",
  negativeMarks: "0.25",
  duration: 60,
  durationPerQuestion: 60,
  createdAt: new Date(),
  rubricPoints: null,
  ...extra,
});
const attempt = (extra: Row = {}): Row => ({
  id: 50,
  assessmentId: 7,
  studentId: 1,
  status: "pending",
  language: "en",
  startedAt: new Date(),
  ...extra,
});
const longAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

const savedAnswers = () =>
  inserts.filter((i) => i.table === studentAnswers).flatMap((i) => i.values as Row[]);
const attemptUpdate = () => updates.find((u) => u.table === assessmentAttempts)?.values;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  inserts = [];
  updates = [];
});

describe("startAssessmentService", () => {
  const setup = (extra: Array<[unknown, Row[][]]> = []) => {
    tables = new Map<unknown, Row[][]>([
      [enrollments, [[{ id: 1 }]]],
      [assessments, [[{ id: 7, isReady: true, maxAttempts: 1, instructorId: 2 }]]],
      [assessmentAttempts, [[], [{ count: 0 }]]],
      [generatedQuestions, [[], [question(1)]]],
      ...extra,
    ]);
  };

  it("rejects a student who is not enrolled", async () => {
    setup([[enrollments, [[]]]]);
    await expect(startAssessmentService(1, 7)).rejects.toThrow(/not enrolled/);
    expect(inserts).toEqual([]);
  });

  it("rejects a new attempt once the limit is used up", async () => {
    setup([[assessmentAttempts, [[], [{ count: 1 }]]]]);
    await expect(startAssessmentService(1, 7)).rejects.toThrow(/maximum number of attempts/);
    expect(inserts).toEqual([]);
  });

  it("shares one paid generation between simultaneous starts, then allows a retry", async () => {
    tables = new Map<unknown, Row[][]>([
      [enrollments, [[{ id: 1 }]]],
      [assessments, [[{ id: 7, isReady: true, maxAttempts: 1, instructorId: 2 }]]],
      [assessmentAttempts, [[attempt()]]],
      [generatedQuestions, [[], [], [question(1)]]],
    ]);
    let finish = () => {};
    mocks.generate.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    const both = Promise.all([startAssessmentService(1, 7, "ur"), startAssessmentService(1, 7, "en")]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    finish();
    expect((await both).map((r) => r.language)).toEqual(["ur", "ur"]);
    expect(mocks.generate).toHaveBeenCalledTimes(1);

    tables.set(generatedQuestions, [[]]);
    mocks.generate.mockRejectedValueOnce(new Error("AI down"));
    await expect(startAssessmentService(1, 7)).rejects.toThrow("AI down");
    // Closed without questions, it neither uses up a try nor shows as an exam in progress.
    expect(attemptUpdate()).toMatchObject({ status: "abandoned" });
    tables.set(generatedQuestions, [[], [question(1)]]);
    await startAssessmentService(1, 7);
    expect(mocks.generate).toHaveBeenCalledTimes(3);
  });

  it("opens the exam when another run wrote it although this one failed", async () => {
    setup([
      [assessmentAttempts, [[], [{ count: 0 }], [attempt()]]],
      [generatedQuestions, [[], [question(1)]]],
    ]);
    mocks.generate.mockRejectedValueOnce(new Error("AI down"));
    expect(await startAssessmentService(1, 7)).toMatchObject({ attemptId: 50, status: "pending", questions: [{ id: 1 }] });
    expect(attemptUpdate()).toBeUndefined();
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("creates an attempt and never sends the correct answer", async () => {
    setup();
    const result = await startAssessmentService(1, 7);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ attemptId: 50, status: "pending" });
    expect(result.questions).toHaveLength(1);
    const sent = JSON.stringify(result.questions);
    expect(sent).not.toMatch(/correct_?answer/i);
    expect(sent).not.toMatch(/rubric/i);
  });

  it("marks an attempt by staff, so that it stays out of class figures", async () => {
    for (const [role, isStaff] of [["student", false], ["instructor", true], ["admin", true], ["super_admin", true]] as const) {
      inserts = [];
      setup();
      await startAssessmentService(1, 7, "en", role);
      expect(inserts.find((i) => i.table === assessmentAttempts)?.values).toMatchObject({ isStaff });
    }
  });

  it("requires enrollment whatever the role", async () => {
    setup([[enrollments, [[]]]]);
    await expect(startAssessmentService(1, 7, "en", "super_admin")).rejects.toThrow(/not enrolled/);
  });

  it("resumes an open attempt instead of creating another", async () => {
    setup([
      [assessmentAttempts, [[attempt()]]],
      [generatedQuestions, [[question(1)]]],
    ]);
    expect(await startAssessmentService(1, 7)).toMatchObject({ attemptId: 50 });
    expect(inserts).toEqual([]);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  const minutes = (count: number) => new Date(Date.now() + count * 60_000);
  const withWindow = (window: Row): [unknown, Row[][]] => [
    assessments,
    [[{ id: 7, isReady: true, maxAttempts: 1, instructorId: 2, endsAtClose: true, ...window }]],
  ];

  it("refuses to start before the opening and from the closing time on", async () => {
    setup([withWindow({ opensAt: minutes(1) })]);
    await expect(startAssessmentService(1, 7)).rejects.toThrow(/not open yet/);
    setup([withWindow({ opensAt: minutes(-60), closesAt: minutes(0) })]);
    await expect(startAssessmentService(1, 7)).rejects.toThrow(/closed/);
    expect(inserts).toEqual([]);
  });

  it("gives a late student only the time until closing, unless everyone keeps the full time", async () => {
    const closesAt = minutes(0.5);
    for (const [endsAtClose, most] of [[true, 30], [false, 60]] as const) {
      inserts = [];
      setup([withWindow({ opensAt: minutes(-60), closesAt, endsAtClose })]);
      const { remainingSeconds } = (await startAssessmentService(1, 7)) as { remainingSeconds: number };
      expect(remainingSeconds).toBeGreaterThan(most - 3);
      expect(remainingSeconds).toBeLessThanOrEqual(most);
      expect(inserts.find((i) => i.table === assessmentAttempts)?.values).toMatchObject({ closesAt: endsAtClose ? closesAt : null });
    }
  });

  it("resumes after closing only where the full time is kept, and writes nothing for a closed exam", async () => {
    const closed = withWindow({ closesAt: minutes(-10) });
    const running = attempt({ startedAt: minutes(-20), closesAt: minutes(-10) });
    const long = question(1, { durationPerQuestion: 3600, createdAt: minutes(-20) });
    setup([closed, [assessmentAttempts, [[running]]], [generatedQuestions, [[long]]]]);
    await expect(startAssessmentService(1, 7)).rejects.toMatchObject({ code: "ATTEMPT_EXPIRED" });

    setup([withWindow({ closesAt: minutes(-10), endsAtClose: false }), [assessmentAttempts, [[running]]], [generatedQuestions, [[long]]]]);
    expect(await startAssessmentService(1, 7)).toMatchObject({ attemptId: 50, status: "pending" });

    setup([closed, [assessmentAttempts, [[running]]], [generatedQuestions, [[]]]]);
    await expect(startAssessmentService(1, 7)).rejects.toThrow(/closed/);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("closes an open attempt whose time has run out", async () => {
    setup([
      [assessmentAttempts, [[attempt({ startedAt: longAgo })]]],
      [generatedQuestions, [[question(1, { createdAt: longAgo })]]],
    ]);
    await expect(startAssessmentService(1, 7)).rejects.toMatchObject({ statusCode: 400 });
    expect(attemptUpdate()).toEqual({ status: "abandoned" });
  });
});

describe("submitAssessmentService", () => {
  const setup = (questions: Row[], attempts: Row[][] = [[attempt()]]) => {
    tables = new Map<unknown, Row[][]>([
      [assessmentAttempts, attempts],
      [generatedQuestions, [questions]],
      [assessments, [[{ id: 7, isReady: true, instructorId: 2 }]]],
    ]);
  };

  it("adds marks, applies negative marking, and ignores blanks and foreign questions", async () => {
    setup([question(1), question(2), question(3)]);
    const result = await submitAssessmentService(1, 7, 50, [
      { questionId: 1, answer: "yes" },
      { questionId: 2, answer: "No" },
      { questionId: 3, answer: "" },
      { questionId: 999, answer: "Yes" },
    ]);
    expect(result).toMatchObject({ score: 0.75, correctAnswers: 1, totalQuestions: 3, pendingGradingCount: 0 });
    expect(savedAnswers().map((a) => [a["questionId"], a["score"]])).toEqual([
      [1, "1"],
      [2, "-0.25"],
      [3, "0"],
    ]);
    expect(attemptUpdate()).toMatchObject({ status: "completed", score: "0.75" });
  });

  it("tells a student nothing about the result while the exam keeps it back", async () => {
    mocks.isVisible = false;
    setup([question(1)]);
    const result = await submitAssessmentService(1, 7, 50, [{ questionId: 1, answer: "yes" }]);
    mocks.isVisible = true;
    expect(result).toEqual({ attemptId: 50, status: "completed", isResultHidden: true });
    expect(attemptUpdate()).toMatchObject({ status: "completed" });
  });

  it("never lets the total go below zero", async () => {
    setup([question(1)]);
    expect(await submitAssessmentService(1, 7, 50, [{ questionId: 1, answer: "No" }])).toMatchObject({ score: 0 });
  });

  it("stores one answer when a question is sent twice", async () => {
    setup([question(1)]);
    await submitAssessmentService(1, 7, 50, [
      { questionId: 1, answer: "No" },
      { questionId: 1, answer: "Yes" },
    ]);
    expect(savedAnswers()).toHaveLength(1);
    expect(savedAnswers()[0]).toMatchObject({ studentAnswer: "Yes", isCorrect: true });
  });

  it("holds a written answer for regrading when the AI is down", async () => {
    mocks.generateContent.mockRejectedValue(new Error("down"));
    setup([question(1), question(2, { questionType: "short_answer", correctAnswer: "Because." })]);
    const result = await submitAssessmentService(1, 7, 50, [
      { questionId: 1, answer: "Yes" },
      { questionId: 2, answer: "A paraphrase" },
    ]);
    expect(result).toMatchObject({ score: 1, pendingGradingCount: 1 });
    expect(savedAnswers()[1]).toMatchObject({ isCorrect: null, score: null });
  });

  it("rejects a late submission and closes the attempt", async () => {
    setup([question(1, { createdAt: longAgo })], [[attempt({ startedAt: longAgo })]]);
    await expect(
      submitAssessmentService(1, 7, 50, [{ questionId: 1, answer: "Yes" }])
    ).rejects.toThrow(/time limit has expired/);
    expect(attemptUpdate()).toEqual({ status: "abandoned" });
    expect(savedAnswers()).toEqual([]);
  });

  it("rejects missing and already submitted attempts", async () => {
    setup([question(1)], [[]]);
    await expect(submitAssessmentService(1, 7, 50, [])).rejects.toMatchObject({ statusCode: 404 });
    setup([question(1)], [[attempt({ status: "completed" })]]);
    await expect(submitAssessmentService(1, 7, 50, [])).rejects.toThrow(/already been submitted/);
  });

  it("saves nothing when a second submission wins the race during grading", async () => {
    setup([question(1)], [[attempt()], [attempt({ status: "completed" })]]);
    await expect(
      submitAssessmentService(1, 7, 50, [{ questionId: 1, answer: "Yes" }])
    ).rejects.toThrow(/already been submitted/);
    expect(savedAnswers()).toEqual([]);
  });
});
