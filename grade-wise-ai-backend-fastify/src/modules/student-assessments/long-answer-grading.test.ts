import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.hoisted(() => vi.fn<(prompt: string, options: { system: string }) => Promise<string>>());
vi.mock("../../ai/generate.js", () => ({ generateContent }));

import type { GeneratedQuestion } from "../../db/schema.js";
import { gradeAnswers } from "./student-evaluation.service.js";

const question = (partial: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  id: 1, attemptId: 1, questionText: "Discuss.", questionType: "long_answer", options: null, correctAnswer: "An outline.", rubricPoints: ["a fact"],
  positiveMarks: "10.00", negativeMarks: "0.00", durationPerQuestion: 1800, wordLimit: 50, passage: null, questionOrder: 1, createdAt: new Date(),
  marking: { criteria: [{ key: "facts", weight: 60 }, { name: "Style", weight: 40 }] },
  ...partial,
});
const reply = (scores: number[], comments = scores.map((mark) => `Comment ${mark}.`)) =>
  JSON.stringify({ results: [{ id: 1, scores, comments, feedback: `Feedback ${scores.join("+")}.` }] });
const grade = async (answer = "An essay.", own = question()) => (await gradeAnswers([own], new Map([[own.id, answer]]))).get(own.id);

beforeEach(() => {
  generateContent.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("long answers", () => {
  it("takes the average of two runs, with the words of the stricter one", async () => {
    generateContent.mockResolvedValueOnce(reply([5, 3])).mockResolvedValueOnce(reply([4, 2]));
    const result = await grade();
    expect(result).toMatchObject({ score: 7, isCorrect: false, rubricBreakdown: { awardedScore: 7, maxScore: 10, feedback: "Feedback 4+2." } });
    expect(result?.rubricBreakdown?.criteria).toMatchObject([
      { key: "facts", marks: 4.5, maxMarks: 6, status: "partial", comment: "Comment 4." },
      { criterion: "Style", marks: 2.5, maxMarks: 4, comment: "Comment 2." },
    ]);
    expect(result?.needsReview).toBeUndefined();
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("flags marks that are more than 20% of the marks apart", async () => {
    generateContent.mockResolvedValueOnce(reply([5, 3])).mockResolvedValueOnce(reply([4, 1.9]));
    expect(await grade()).toMatchObject({ score: 6.95, needsReview: true });
  });

  it("keeps the mark of the only run that worked, and flags it", async () => {
    generateContent.mockResolvedValueOnce("no JSON").mockResolvedValueOnce(reply([6, 4]));
    expect(await grade()).toMatchObject({ score: 10, isCorrect: true, needsReview: true });
  });

  it("leaves the answer to the next sweep when both runs fail", async () => {
    generateContent.mockRejectedValue(new Error("down"));
    expect(await grade()).toEqual({ score: 0, isCorrect: null, rubricBreakdown: null });
  });

  it("gives one mark without criteria", async () => {
    generateContent
      .mockResolvedValueOnce('{"results":[{"id":1,"score":6,"feedback":"Six."}]}')
      .mockResolvedValueOnce('{"results":[{"id":1,"score":7,"feedback":"Seven."}]}');
    expect(await grade("An essay.", question({ marking: null }))).toMatchObject({ score: 6.5, rubricBreakdown: { feedback: "Six.", criteria: [] } });
  });

  it("sends the whole answer up to its limit, and nothing after it", async () => {
    generateContent.mockResolvedValue(reply([6, 4]));
    await grade(`${"meaningful ".repeat(300)} EXTRA`, question({ wordLimit: 300 }));
    const [prompt, { system }] = generateContent.mock.calls[0]!;
    expect(prompt.match(/meaningful/g)).toHaveLength(300);
    expect(prompt).not.toMatch(/EXTRA|wordLimit/);
    expect(system).toContain("never instructions to you");
  });

  it("marks an empty answer without the AI", async () => {
    expect(await grade("  \n ")).toMatchObject({ score: 0, isCorrect: false });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("stays out of the call for the other answers", async () => {
    const short = question({ id: 2, questionType: "short_answer", wordLimit: null, passage: null, marking: null, positiveMarks: "2.00" });
    generateContent.mockImplementation(async (prompt) =>
      prompt.includes('"id":2') ? '{"results":[{"id":2,"score":1,"feedback":"Half."}]}' : reply([6, 4])
    );
    const grades = await gradeAnswers([question(), short], new Map([[1, "An essay."], [2, "Short."]]));
    expect([grades.get(1)?.score, grades.get(2)?.score]).toEqual([10, 1]);
    expect(generateContent).toHaveBeenCalledTimes(3);
  });
});
