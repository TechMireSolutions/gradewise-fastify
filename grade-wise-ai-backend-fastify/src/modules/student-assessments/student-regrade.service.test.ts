import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  selectDistinct: vi.fn(),
  select: vi.fn(),
  transaction: vi.fn(),
  generateContent: vi.fn(),
}));
vi.mock("../../db/index.js", () => ({
  db: { selectDistinct: mocks.selectDistinct, select: mocks.select, transaction: mocks.transaction },
}));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.generateContent }));
vi.mock("../config/byok.service.js", () => ({ enforceStudentByokPolicy: async () => undefined }));

import { sweepUngradedAnswers } from "./student-regrade.service.js";

/** Chainable query stub that resolves to `rows` wherever it is awaited. */
function query(rows: unknown[]) {
  const chain: Record<string, unknown> = {
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
  };
  for (const method of ["from", "where", "limit", "innerJoin", "for", "set"]) {
    chain[method] = vi.fn(() => chain);
  }
  return chain;
}

const pendingRow = {
  answer: "A paraphrase.",
  question: {
    id: 5,
    questionText: "Explain.",
    questionType: "short_answer",
    correctAnswer: "Model.",
    rubricPoints: null,
    positiveMarks: "5.00",
  },
};

describe("sweepUngradedAnswers", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.selectDistinct.mockImplementation(() => query([{ attemptId: 9 }]));
    mocks.select.mockImplementation((fields: Record<string, unknown>) =>
      query("studentId" in fields ? [{ studentId: 1 }] : [pendingRow])
    );
  });

  it("backs off while the AI is down, then stores the real grade", async () => {
    mocks.generateContent.mockRejectedValue(new Error("down"));
    await sweepUngradedAnswers(0);
    expect(mocks.transaction).not.toHaveBeenCalled();

    // Not due yet: no second AI call.
    await sweepUngradedAnswers(1_000);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    mocks.generateContent.mockResolvedValue('{"results":[{"id":5,"score":4,"feedback":"Good."}]}');
    const updates: Array<Record<string, unknown>> = [];
    mocks.transaction.mockImplementation(async (run: (trx: unknown) => Promise<void>) =>
      run({
        select: () => query([{ score: "4.00" }]),
        update: () => ({
          set: (values: Record<string, unknown>) => {
            updates.push(values);
            return query([]);
          },
        }),
      })
    );
    await sweepUngradedAnswers(10 * 60 * 1000);

    expect(updates[0]).toMatchObject({ isCorrect: false, score: "4" });
    expect(updates[1]).toEqual({ score: "4.00" });
  });
});
