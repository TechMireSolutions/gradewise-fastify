import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db/index.js", () => ({ db: { select: vi.fn() } }));

const generateContent = vi.fn<
  (prompt: string, options?: { maxOutputTokens?: number; temperature?: number }) => Promise<string>
>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (
    prompt: string,
    options?: { maxOutputTokens?: number; temperature?: number }
  ) => generateContent(prompt, options),
  mapLanguageCode: (lang: string): string => {
    const map: Record<string, string> = {
      all: "All 4 Languages (Combined)",
      en: "English",
      ur: "Urdu",
      ar: "Arabic",
      fa: "Persian",
    };
    return map[lang] ?? "English";
  },
}));

import {
  buildRubricGradingItem,
  buildRubricGradingPrompt,
  collectRubricGradingItems,
  gradeRubricAnswers,
  isRubricGradable,
  parseRubricGradingResponse,
  scoreAnswer,
  type RubricGradingItem,
} from "./rubric-grading.service.js";
import type { GeneratedQuestion } from "../../db/schema.js";

function makeItem(overrides: Partial<RubricGradingItem> = {}): RubricGradingItem {
  return {
    questionId: 101,
    questionText: "Explain weak isolation levels.",
    questionType: "short_answer",
    referenceAnswer:
      "Weak isolation levels let concurrent transactions see inconsistent snapshots; examples include read committed and snapshot isolation.",
    rubricPoints: [
      "Mentions snapshot isolation (1 pt)",
      "Explains the trade-off (2 pts)",
    ],
    studentAnswer:
      "Snapshot isolation gives each transaction a consistent snapshot but can allow write skew.",
    maxScore: 3,
    ...overrides,
  };
}

function makeQuestion(
  overrides: Partial<
    Pick<
      GeneratedQuestion,
      "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks" | "rubricPoints"
    >
  > = {}
): Pick<
  GeneratedQuestion,
  "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks" | "rubricPoints"
> {
  return {
    questionType: "short_answer",
    correctAnswer: "Snapshot isolation",
    positiveMarks: "4",
    negativeMarks: "0.25",
    rubricPoints: ["Mentions snapshot isolation (2 pts)", "Explains the trade-off (2 pts)"],
    ...overrides,
  };
}

describe("rubric grading prompt", () => {
  it("includes the frozen rubric, reference answer, student answer, max score and language", () => {
    const prompt = buildRubricGradingPrompt([makeItem()], "en");

    expect(prompt).toContain("Mentions snapshot isolation (1 pt)");
    expect(prompt).toContain("Explains the trade-off (2 pts)");
    expect(prompt).toContain("Reference answer:");
    expect(prompt).toContain("Weak isolation levels let concurrent transactions");
    expect(prompt).toContain("Snapshot isolation gives each transaction");
    expect(prompt).toContain("Max score: 3");
    expect(prompt).toContain("English");
    expect(prompt).toContain('"awardedScore"');
    expect(prompt).toContain('"criteria"');
    expect(prompt).toContain("never regenerate the question or rubric");
  });

  it("labels each question with its id and uses the assessment language", () => {
    const prompt = buildRubricGradingPrompt(
      [makeItem({ questionId: 101 }), makeItem({ questionId: 202 })],
      "ur"
    );
    expect(prompt).toContain("=== QUESTION 101 ===");
    expect(prompt).toContain("=== QUESTION 202 ===");
    expect(prompt).toContain("Urdu");
    expect(prompt).toContain("101, 202");
  });
});

describe("isRubricGradable / buildRubricGradingItem", () => {
  it("only grades open-ended types that have a rubric and a non-empty answer", () => {
    const question = makeQuestion();
    expect(isRubricGradable(question, "Snapshot isolation")).toBe(true);
    expect(isRubricGradable(question, "   ")).toBe(false);
    expect(isRubricGradable(question, null)).toBe(false);
    expect(isRubricGradable(makeQuestion({ rubricPoints: [] }), "answer")).toBe(false);
    expect(
      isRubricGradable(makeQuestion({ questionType: "multiple_choice" }), "A")
    ).toBe(false);
    expect(
      isRubricGradable(makeQuestion({ questionType: "fill_in_the_blank" }), "blank")
    ).toBe(true);
  });

  it("builds a grading item from a question and answer", () => {
    const item = buildRubricGradingItem(
      { ...makeQuestion(), id: 9, questionText: "Why?" } as GeneratedQuestion,
      "Because."
    );
    expect(item).toMatchObject({
      questionId: 9,
      questionText: "Why?",
      questionType: "short_answer",
      referenceAnswer: "Snapshot isolation",
      rubricPoints: ["Mentions snapshot isolation (2 pts)", "Explains the trade-off (2 pts)"],
      studentAnswer: "Because.",
      maxScore: 4,
    });
  });

  it("collects only gradable questions that have a submitted answer", () => {
    const questions = [
      { ...makeQuestion(), id: 1, questionText: "Q1" },
      { ...makeQuestion(), id: 2, questionText: "Q2" },
      { ...makeQuestion({ questionType: "multiple_choice" }), id: 3, questionText: "Q3" },
    ] as GeneratedQuestion[];
    const items = collectRubricGradingItems(
      questions,
      new Map([
        [1, "Answer one"],
        [3, "A"],
      ])
    );
    expect(items.map((item) => item.questionId)).toEqual([1]);
  });
});

describe("parseRubricGradingResponse", () => {
  it("maps grades by questionId, rebuilds criteria in frozen-rubric order and ignores invented criteria", () => {
    const raw = JSON.stringify({
      grades: [
        {
          questionId: 101,
          awardedScore: 2.5,
          criteria: [
            {
              criterion: "Explains the trade-off (2 pts)",
              status: "partial",
              comment: "Mentions write skew but not the full trade-off",
            },
            { criterion: "Invented criterion", status: "met" },
          ],
          feedback: "Good answer.",
        },
      ],
    });

    const grades = parseRubricGradingResponse(raw, [makeItem()]);
    const grade = grades.get(101);

    expect(grade?.awardedScore).toBe(2.5);
    expect(grade?.criteria).toEqual([
      { criterion: "Mentions snapshot isolation (1 pt)", status: "missed" },
      {
        criterion: "Explains the trade-off (2 pts)",
        status: "partial",
        comment: "Mentions write skew but not the full trade-off",
      },
    ]);
    expect(grade?.feedback).toBe("Good answer.");
  });

  it("matches criteria case-insensitively and accepts status aliases", () => {
    const raw = JSON.stringify([
      {
        questionId: 101,
        awardedScore: "3",
        criteria: [
          { criterion: "  mentions SNAPSHOT isolation (1 pt) ", status: "yes" },
          { criterion: "explains the trade-off (2 pts)", status: "fully" },
        ],
      },
    ]);
    const grade = parseRubricGradingResponse(raw, [makeItem()]).get(101);
    expect(grade?.awardedScore).toBe(3);
    expect(grade?.criteria.map((criterion) => criterion.status)).toEqual(["met", "missed"]);
  });

  it("clamps scores to the max score and rounds to two decimals", () => {
    const high = parseRubricGradingResponse(
      JSON.stringify([{ questionId: 101, awardedScore: 99, criteria: [] }]),
      [makeItem()]
    ).get(101);
    expect(high?.awardedScore).toBe(3);

    const low = parseRubricGradingResponse(
      JSON.stringify([{ questionId: 101, awardedScore: -4, criteria: [] }]),
      [makeItem()]
    ).get(101);
    expect(low?.awardedScore).toBe(0);

    const rounded = parseRubricGradingResponse(
      JSON.stringify([{ questionId: 101, awardedScore: 2.555, criteria: [] }]),
      [makeItem()]
    ).get(101);
    expect(rounded?.awardedScore).toBe(2.56);
  });

  it("rejects invalid scores, unknown question ids and malformed responses", () => {
    expect(
      parseRubricGradingResponse(
        JSON.stringify([{ questionId: 101, awardedScore: "not-a-number" }]),
        [makeItem()]
      ).size
    ).toBe(0);
    expect(
      parseRubricGradingResponse(
        JSON.stringify([{ questionId: 999, awardedScore: 2 }]),
        [makeItem()]
      ).size
    ).toBe(0);
    expect(parseRubricGradingResponse("not json", [makeItem()]).size).toBe(0);
    expect(parseRubricGradingResponse("", [makeItem()]).size).toBe(0);
  });

  it("tolerates fenced JSON and takes the first grade for a duplicated questionId", () => {
    const raw = `\`\`\`json\n${JSON.stringify({
      grades: [
        { questionId: 101, awardedScore: 1, criteria: [] },
        { questionId: 101, awardedScore: 3, criteria: [] },
      ],
    })}\n\`\`\``;
    const grades = parseRubricGradingResponse(raw, [makeItem()]);
    expect(grades.size).toBe(1);
    expect(grades.get(101)?.awardedScore).toBe(1);
  });
});

describe("gradeRubricAnswers", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("batches 12 answers into 2 calls and returns grades for every question", async () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      makeItem({ questionId: index + 1, questionText: `Question ${index + 1}` })
    );
    generateContent.mockImplementation(async (prompt) => {
      const ids = [...prompt.matchAll(/=== QUESTION (\d+) ===/g)].map((match) =>
        Number(match[1])
      );
      return JSON.stringify({
        grades: ids.map((questionId) => ({
          questionId,
          awardedScore: 1.5,
          criteria: [],
          feedback: "ok",
        })),
      });
    });

    const grades = await gradeRubricAnswers(items, "en");

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(grades.size).toBe(12);
    expect(grades.get(1)?.awardedScore).toBe(1.5);
    expect(grades.get(12)?.awardedScore).toBe(1.5);
  });

  it("returns an empty map and does not throw when the provider fails", async () => {
    generateContent.mockRejectedValue(new Error("provider down"));
    const grades = await gradeRubricAnswers([makeItem()], "en");
    expect(grades.size).toBe(0);
  });

  it("returns an empty map when the response is unusable", async () => {
    generateContent.mockResolvedValue("not a grading response");
    const grades = await gradeRubricAnswers([makeItem()], "en");
    expect(grades.size).toBe(0);
  });
});

describe("scoreAnswer", () => {
  const grade = {
    questionId: 101,
    awardedScore: 3,
    criteria: [
      { criterion: "Mentions snapshot isolation (2 pts)", status: "met" as const },
      { criterion: "Explains the trade-off (2 pts)", status: "partial" as const },
    ],
    feedback: "Good but incomplete.",
  };

  it("awards partial credit with no negative marks for rubric-graded answers", () => {
    const result = scoreAnswer(makeQuestion(), "Student answer", grade);
    expect(result.score).toBe(3);
    expect(result.isCorrect).toBe(false);
    expect(result.rubricBreakdown).toEqual({
      awardedScore: 3,
      maxScore: 4,
      criteria: grade.criteria,
      feedback: "Good but incomplete.",
    });
  });

  it("marks a rubric-graded answer correct only at full marks", () => {
    const result = scoreAnswer(
      makeQuestion(),
      "Student answer",
      { ...grade, awardedScore: 4 }
    );
    expect(result.score).toBe(4);
    expect(result.isCorrect).toBe(true);
  });

  it("clamps out-of-range rubric scores", () => {
    expect(scoreAnswer(makeQuestion(), "answer", { ...grade, awardedScore: 99 }).score).toBe(4);
    expect(scoreAnswer(makeQuestion(), "answer", { ...grade, awardedScore: -2 }).score).toBe(0);
  });

  it("falls back to exact-match grading when no valid rubric grade exists", () => {
    const exact = scoreAnswer(makeQuestion(), "Snapshot isolation");
    expect(exact.score).toBe(4);
    expect(exact.isCorrect).toBe(true);
    expect(exact.rubricBreakdown).toBeNull();

    const wrong = scoreAnswer(makeQuestion(), "Something else");
    expect(wrong.score).toBe(-0.25);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.rubricBreakdown).toBeNull();

    const empty = scoreAnswer(makeQuestion(), "");
    expect(empty.score).toBe(0);
    expect(empty.isCorrect).toBe(false);
  });

  it("keeps objective grading unchanged even if a grade is supplied", () => {
    const question = makeQuestion({
      questionType: "multiple_choice",
      correctAnswer: "A",
      rubricPoints: ["Mentions A (1 pt)"],
    });
    const result = scoreAnswer(question, "A", grade);
    expect(result.score).toBe(4);
    expect(result.isCorrect).toBe(true);
    expect(result.rubricBreakdown).toBeNull();
  });

  it("does not rubric-grade legacy questions without rubricPoints", () => {
    const question = makeQuestion({ rubricPoints: null });
    const result = scoreAnswer(question, "Something else", grade);
    expect(result.score).toBe(-0.25);
    expect(result.rubricBreakdown).toBeNull();
  });
});
