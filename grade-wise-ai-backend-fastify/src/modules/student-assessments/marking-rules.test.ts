import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.hoisted(() => vi.fn<(prompt: string) => Promise<string>>());
vi.mock("../../ai/generate.js", () => ({ generateContent }));

import type { GeneratedQuestion } from "../../db/schema.js";
import { deterministicGrade, isOpenEndedQuestion } from "./local-grading.js";
import { gradeAnswers } from "./student-evaluation.service.js";

const question = (partial: Partial<GeneratedQuestion>): GeneratedQuestion => ({
  id: 1, attemptId: 1, questionText: "Q", questionType: "matching", options: null, correctAnswer: "", rubricPoints: null,
  positiveMarks: "2.00", negativeMarks: "0.50", marking: null, durationPerQuestion: 60, wordLimit: null, passage: null, questionOrder: 1, createdAt: new Date(),
  ...partial,
});

beforeEach(() => generateContent.mockReset());

describe("matching pairs", () => {
  const key = JSON.stringify([["a", "1"], ["b", "2"], ["c", "3"], ["d", "4"]]);
  const scoreOf = (answer: string, perPair: boolean) =>
    deterministicGrade(question({ correctAnswer: key, marking: { perPair } }), answer);
  const pairs = (...matches: string[]) => JSON.stringify(matches.map((match, i) => ["abcd"[i], match]));

  it.each([
    ["all", pairs("1", "2", "3", "4"), 2, 2],
    ["three", pairs("1", "2", "3", "9"), 1.5, -0.5],
    ["one of one tried", pairs("1"), 0.5, -0.5],
    ["none", pairs("4", "3", "2", "1"), -0.5, -0.5],
    ["nothing tried", "", 0, 0],
  ])("%s correct", (_what, answer, perPair, allOrNothing) => {
    expect(scoreOf(answer, true).score).toBe(perPair);
    expect(scoreOf(answer, false).score).toBe(allOrNothing);
  });

  it("rounds to two decimals, and takes nothing when every match was removed", () => {
    const three = question({ correctAnswer: pairs("1", "2", "3"), positiveMarks: "1.00", marking: { perPair: true } });
    expect(deterministicGrade(three, pairs("1", "2", "9"))).toEqual({ score: 0.67, isCorrect: false, rubricBreakdown: null });
    expect(deterministicGrade(three, "[]").score).toBe(0);
  });
});

describe("blanks", () => {
  const blank = (acceptsSameMeaning: boolean) =>
    question({ questionType: "fill_in_the_blank", correctAnswer: "Cell wall", marking: { acceptsSameMeaning } });

  it("never ask the AI when only the exact word counts", async () => {
    expect(isOpenEndedQuestion(blank(false))).toBe(false);
    expect((await gradeAnswers([blank(false)], new Map([[1, "membrane"]]))).get(1)).toMatchObject({ score: -0.5, isCorrect: false });
    expect((await gradeAnswers([blank(false)], new Map([[1, " cell  WALL "]]))).get(1)).toMatchObject({ score: 2, isCorrect: true });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("ask the AI about other words when the same meaning counts", async () => {
    generateContent.mockResolvedValue('{"results":[{"id":1,"score":2}]}');
    expect((await gradeAnswers([blank(true)], new Map([[1, "wall of the cell"]]))).get(1)?.score).toBe(2);
    expect(generateContent).toHaveBeenCalledOnce();
  });
});

describe("several blanks", () => {
  const blanks = (partial: Partial<GeneratedQuestion> = {}) =>
    question({ questionType: "fill_in_the_blank", correctAnswer: '["leaf","sugar"]', marking: { acceptsSameMeaning: true }, ...partial });
  const gradeOf = async (answer: unknown, partial?: Partial<GeneratedQuestion>) =>
    (await gradeAnswers([blanks(partial)], new Map([[1, JSON.stringify(answer)]]))).get(1);

  it("need no AI when each one is right or empty", async () => {
    expect(await gradeOf(["Leaf", " sugar"])).toMatchObject({ score: 2, isCorrect: true });
    expect(await gradeOf(["leaf", ""])).toMatchObject({
      score: 1,
      isCorrect: false,
      rubricBreakdown: { criteria: [{ criterion: "1. leaf", marks: 1, maxMarks: 1 }, { criterion: "2. sugar", marks: 0, maxMarks: 1 }] },
    });
    expect(await gradeOf(["", ""])).toMatchObject({ score: 0, isCorrect: false });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("let the AI judge only the words that differ", async () => {
    generateContent.mockResolvedValue('{"results":[{"id":1,"scores":[0,1]}]}');
    expect(await gradeOf(["leaf", "glucose"])).toMatchObject({ score: 2, isCorrect: true });
    generateContent.mockResolvedValue('{"results":[{"id":1,"scores":[1,1]}]}');
    expect(await gradeOf(["", "glucose"])).toMatchObject({ score: 1, isCorrect: false });
  });

  it("with a word bank need no AI, and lose marks only when none is right", async () => {
    const options = ["salt", "leaf", "sugar", "root"];
    expect(await gradeOf(["leaf", "salt"], { options })).toMatchObject({ score: 1 });
    expect(await gradeOf(["salt", "leaf"], { options })).toMatchObject({ score: -0.5, isCorrect: false });
    expect(generateContent).not.toHaveBeenCalled();
  });
});

describe("short answers with criteria", () => {
  const short = question({
    questionType: "short_answer",
    correctAnswer: "Model answer",
    marking: { criteria: [{ key: "facts", weight: 50 }, { name: "Examples: two", weight: 30 }, { key: "terms", weight: 20 }] },
  });
  const grade = async (reply: object, answer = "My answer") => {
    generateContent.mockResolvedValue(JSON.stringify({ results: [{ id: 1, feedback: "Add an example.", ...reply }] }));
    return (await gradeAnswers([short], new Map([[1, answer]]))).get(1);
  };

  it("adds up the marks of each criterion, and never gives more than its share", async () => {
    const result = await grade({ scores: [5, "0.25", -1] });
    expect(result).toMatchObject({ score: 1.25, isCorrect: false });
    expect(result?.rubricBreakdown).toEqual({
      awardedScore: 1.25,
      maxScore: 2,
      feedback: "Add an example.",
      criteria: [
        { criterion: "Correct facts", key: "facts", status: "met", marks: 1, maxMarks: 1 },
        { criterion: "Examples: two", status: "partial", marks: 0.25, maxMarks: 0.6 },
        { criterion: "Key terms", key: "terms", status: "missed", marks: 0, maxMarks: 0.4 },
      ],
    });
    const payload = generateContent.mock.calls[0]?.[0] ?? "";
    expect(payload).toContain('{"name":"Examples: two","maxPoints":0.6}');
    expect(payload).not.toContain("weight");
  });

  it.each([[{ score: 2 }], [{ scores: [1, 1] }], [{ scores: [1, null, 0] }], [{ scores: [1, "", 0] }], [{ scores: "1,1,0" }]])(
    "leaves the answer ungraded after the reply %j",
    async (reply) => {
      expect(await grade(reply)).toEqual({ score: 0, isCorrect: null, rubricBreakdown: null });
    }
  );

  it("gives the model answer full marks without the AI", async () => {
    const result = await grade({}, "model answer");
    expect(result).toMatchObject({ score: 2, isCorrect: true });
    expect(result?.rubricBreakdown?.criteria.map(({ marks }) => marks)).toEqual([1, 0.6, 0.4]);
    expect(generateContent).not.toHaveBeenCalled();
  });
});
