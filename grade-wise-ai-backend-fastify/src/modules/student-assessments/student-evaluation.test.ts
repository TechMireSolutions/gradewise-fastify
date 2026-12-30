import { describe, it, expect, vi, beforeEach } from "vitest";

const generateContent = vi.fn<
  (prompt: string, options?: Record<string, unknown>) => Promise<string>
>();
vi.mock("../../ai/generate.js", () => ({
  generateContent: (prompt: string, options?: Record<string, unknown>) =>
    generateContent(prompt, options),
}));

import {
  buildDomainHint,
  buildGradingPayload,
  capGradingFeedback,
  collectUngradedOpenEndedItems,
  deterministicGrade,
  evaluateAnswer,
  gradeAnswers,
  gradeOpenEndedAnswers,
  normalizeMatchPairs,
  parseGradingResponse,
} from "./student-evaluation.service.js";
import type { GeneratedQuestion } from "../../db/schema.js";

function mockQuestion(partial: Partial<GeneratedQuestion>): GeneratedQuestion {
  return {
    id: 1,
    attemptId: 1,
    questionText: "Sample question?",
    questionType: "multiple_choice",
    options: ["A", "B", "C", "D"],
    correctAnswer: "A",
    rubricPoints: null,
    positiveMarks: "1.00",
    negativeMarks: "0.25",
    durationPerQuestion: 60,
    questionOrder: 1,
    createdAt: new Date(),
    ...partial,
  };
}

describe("student-evaluation.service", () => {
  describe("normalizeMatchPairs", () => {
    it("returns null for non-string, empty, or invalid JSON", () => {
      expect(normalizeMatchPairs("")).toBeNull();
      expect(normalizeMatchPairs("invalid json")).toBeNull();
      expect(normalizeMatchPairs("123")).toBeNull();
    });

    it("parses array of tuples", () => {
      const input = JSON.stringify([["Cat", "Feline"], ["Dog", "Canine"]]);
      const result = normalizeMatchPairs(input);
      expect(result).toEqual([
        ["cat", "feline"],
        ["dog", "canine"],
      ]);
    });

    it("parses array of single-key objects", () => {
      const input = JSON.stringify([{ Cat: "Feline" }, { Dog: "Canine" }]);
      const result = normalizeMatchPairs(input);
      expect(result).toEqual([
        ["cat", "feline"],
        ["dog", "canine"],
      ]);
    });

    it("parses key-value map object", () => {
      const input = JSON.stringify({ France: "Paris", Japan: "Tokyo" });
      const result = normalizeMatchPairs(input);
      expect(result).toEqual([
        ["france", "paris"],
        ["japan", "tokyo"],
      ]);
    });
  });

  describe("evaluateAnswer", () => {
    it("returns false for empty answers or missing correct answer", () => {
      const q = mockQuestion({ correctAnswer: "option a" });
      expect(evaluateAnswer(q, "")).toBe(false);

      const qEmpty = mockQuestion({ correctAnswer: "" });
      expect(evaluateAnswer(qEmpty, "option a")).toBe(false);
    });

    it("evaluates exact matching with whitespace and case insensitivity", () => {
      const q = mockQuestion({ correctAnswer: "Photosynthesis" });
      expect(evaluateAnswer(q, "photosynthesis")).toBe(true);
      expect(evaluateAnswer(q, "  Photosynthesis  ")).toBe(true);
      expect(evaluateAnswer(q, "PHOTOSYNTHESIS")).toBe(true);
      expect(evaluateAnswer(q, "cellular respiration")).toBe(false);
    });

    it("evaluates matching question types accurately", () => {
      const correctStr = JSON.stringify([["A", "1"], ["B", "2"]]);
      const q = mockQuestion({ questionType: "matching", correctAnswer: correctStr });

      const studentCorrect = JSON.stringify([["a", "1"], ["b", "2"]]);
      expect(evaluateAnswer(q, studentCorrect)).toBe(true);

      const studentObjectFormat = JSON.stringify({ a: "1", b: "2" });
      expect(evaluateAnswer(q, studentObjectFormat)).toBe(true);

      const studentWrong = JSON.stringify([["a", "2"], ["b", "1"]]);
      expect(evaluateAnswer(q, studentWrong)).toBe(false);
    });

    it("evaluates true/false questions with synonyms", () => {
      const qTrue = mockQuestion({ questionType: "true_false", correctAnswer: "True" });
      expect(evaluateAnswer(qTrue, "true")).toBe(true);
      expect(evaluateAnswer(qTrue, "yes")).toBe(true);
      expect(evaluateAnswer(qTrue, "correct")).toBe(true);
      expect(evaluateAnswer(qTrue, "right")).toBe(true);
      expect(evaluateAnswer(qTrue, "ا")).toBe(true);
      expect(evaluateAnswer(qTrue, "false")).toBe(false);

      const qFalse = mockQuestion({ questionType: "true_false", correctAnswer: "False" });
      expect(evaluateAnswer(qFalse, "false")).toBe(true);
      expect(evaluateAnswer(qFalse, "no")).toBe(true);
      expect(evaluateAnswer(qFalse, "incorrect")).toBe(true);
      expect(evaluateAnswer(qFalse, "wrong")).toBe(true);
      expect(evaluateAnswer(qFalse, "ب")).toBe(true);
      expect(evaluateAnswer(qFalse, "true")).toBe(false);
    });

    it.each([
      ["درست", "true", "false"],
      ["صواب", "true", "false"],
      ["صحیح", "true", "false"],
      ["غلط", "false", "true"],
      ["خطأ", "false", "true"],
    ])("grades localized true/false key %s correctly", (correctAnswer, right, wrong) => {
      const question = mockQuestion({ questionType: "true_false", correctAnswer });
      expect(evaluateAnswer(question, right)).toBe(true);
      expect(evaluateAnswer(question, wrong)).toBe(false);
    });

    it("does not penalize the student when a true/false key is unreadable", () => {
      const question = mockQuestion({ questionType: "true_false", correctAnswer: "maybe" });
      expect(deterministicGrade(question, "true")).toMatchObject({ score: 0, isCorrect: false });
    });
  });
});

describe("strict two-pass grading", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("grades objective questions locally and never calls the LLM", async () => {
    const questions = [
      mockQuestion({
        id: 1,
        questionType: "multiple_choice",
        correctAnswer: "B",
        positiveMarks: "2.00",
        negativeMarks: "0.50",
      }),
      mockQuestion({
        id: 2,
        questionType: "true_false",
        correctAnswer: "True",
        positiveMarks: "1.00",
        negativeMarks: "0.25",
      }),
      mockQuestion({
        id: 3,
        questionType: "matching",
        correctAnswer: JSON.stringify([["A", "1"], ["B", "2"]]),
      }),
    ];
    const answers = new Map<number, string>([
      [1, "B"],
      [2, "no"],
      [3, JSON.stringify([["A", "1"], ["B", "2"]])],
    ]);

    const grades = await gradeAnswers(questions, answers, {
      domainHint: "Subject: X | Terms: a",
    });

    expect(generateContent).not.toHaveBeenCalled();
    expect(grades.get(1)).toEqual({ score: 2, isCorrect: true, rubricBreakdown: null });
    expect(grades.get(2)).toEqual({ score: -0.25, isCorrect: false, rubricBreakdown: null });
    expect(grades.get(3)).toEqual({ score: 1, isCorrect: true, rubricBreakdown: null });
  });

  it("does not call the LLM when all open-ended answers already match exactly", async () => {
    const question = mockQuestion({
      id: 41,
      questionType: "short_answer",
      correctAnswer: "exact answer",
      positiveMarks: "1.00",
    });
    const grades = await gradeAnswers(
      [question],
      new Map([[41, "exact answer"]])
    );
    expect(generateContent).not.toHaveBeenCalled();
    expect(grades.get(41)).toMatchObject({ score: 1, isCorrect: true, rubricBreakdown: null });
  });

  it("sends only ungraded open-ended answers in exactly one LLM call", async () => {
    const questions = [
      mockQuestion({
        id: 11,
        questionType: "short_answer",
        questionText: "Explain X.",
        correctAnswer: "X because Y.",
        rubricPoints: ["Mentions Y (1 pt)", "Explains Z (2 pts)"],
        positiveMarks: "3.00",
        negativeMarks: "0.25",
      }),
      mockQuestion({
        id: 12,
        questionType: "fill_in_the_blank",
        questionText: "Fill blank.",
        correctAnswer: "exact",
        positiveMarks: "1.00",
        rubricPoints: ["Mentions the term (1 pt)"],
      }),
      mockQuestion({
        id: 13,
        questionType: "short_answer",
        questionText: "Exact?",
        correctAnswer: "exact answer",
        positiveMarks: "2.00",
      }),
      mockQuestion({
        id: 14,
        questionType: "short_answer",
        questionText: "Unanswered?",
        correctAnswer: "Some answer",
        positiveMarks: "1.00",
      }),
    ];
    const answers = new Map<number, string>([
      [11, "Because Y and Z."],
      [12, "something else"],
      [13, "exact answer"],
      [14, "   "],
    ]);
    const domainHint =
      "Subject: DB | Terms: transactions, isolation, replication, consistency, availability";

    generateContent.mockResolvedValue(
      JSON.stringify({
        results: [
          { id: 11, score: 2, feedback: "Mentions Y. It misses the explanation of Z." },
          { id: 12, score: 0, feedback: "The blank is not the expected term." },
        ],
      })
    );

    const items = collectUngradedOpenEndedItems(questions, answers);
    expect(items.map((item) => item.id)).toEqual([11, 12]);
    expect(items[0]).toMatchObject({
      id: 11,
      maxPoints: 3,
      question: "Explain X.",
      rubricPoints: ["Mentions Y (1 pt)", "Explains Z (2 pts)"],
      referenceAnswer: "X because Y.",
      studentAnswer: "Because Y and Z.",
    });
    expect(Object.keys(items[0] ?? {}).sort()).toEqual([
      "id",
      "maxPoints",
      "question",
      "referenceAnswer",
      "rubricPoints",
      "studentAnswer",
    ]);

    const payload = JSON.parse(buildGradingPayload(items, domainHint));
    expect(payload.domainHint).toBe(domainHint);
    expect(payload.items).toEqual(items);
    expect(buildGradingPayload(items, domainHint)).not.toContain("\n");

    const grades = await gradeAnswers(questions, answers, { domainHint });

    expect(generateContent).toHaveBeenCalledTimes(1);
    const [prompt, options] = generateContent.mock.calls[0]!;
    expect(prompt).toContain(domainHint);
    expect(prompt).toContain('"referenceAnswer":"X because Y."');
    expect(prompt).toContain(
      '"rubricPoints":["Mentions Y (1 pt)","Explains Z (2 pts)"]'
    );
    expect(prompt).not.toContain("RAW_CHUNK_TEXT_SHOULD_NOT_APPEAR");
    // Rules travel separately from anything a student typed.
    expect(options?.["system"]).toContain("untrusted text");
    expect(options?.["system"]).not.toContain("Because Y and Z.");
    expect(options).toMatchObject({ temperature: 0.1, reasoning: "low", purpose: "grading" });

    expect(grades.get(11)).toEqual({
      score: 2,
      isCorrect: false,
      rubricBreakdown: {
        awardedScore: 2,
        maxScore: 3,
        criteria: [],
        feedback: "Mentions Y. It misses the explanation of Z.",
      },
    });
    expect(grades.get(12)).toEqual({
      score: 0,
      isCorrect: false,
      rubricBreakdown: {
        awardedScore: 0,
        maxScore: 1,
        criteria: [],
        feedback: "The blank is not the expected term.",
      },
    });
    expect(grades.get(13)).toEqual({ score: 2, isCorrect: true, rubricBreakdown: null });
    expect(grades.get(14)).toEqual({ score: 0, isCorrect: false, rubricBreakdown: null });
  });

  it("caps feedback to two sentences and normalizes full-credit feedback", () => {
    const items = [
      {
        id: 1,
        maxPoints: 4,
        question: "Q1",
        rubricPoints: [],
        referenceAnswer: "A",
        studentAnswer: "B",
      },
      {
        id: 2,
        maxPoints: 2,
        question: "Q2",
        rubricPoints: [],
        referenceAnswer: "A",
        studentAnswer: "A",
      },
    ];
    const parsed = parseGradingResponse(
      JSON.stringify({
        results: [
          {
            id: 1,
            score: 1,
            feedback: "First sentence. Second sentence. Third sentence.",
          },
          { id: 2, score: 2, feedback: "Very long praise that should be replaced." },
        ],
      }),
      items
    );

    expect(parsed.get(1)?.feedback).toBe("First sentence. Second sentence.");
    expect(parsed.get(2)?.feedback).toBe("Correct.");
    expect(capGradingFeedback("A. B. C.")).toBe("A. B.");
  });

  it("keeps the finished grades when the reply is cut off", () => {
    const items = [1, 2, 3].map((id) => ({
      id, maxPoints: 1, question: "", rubricPoints: [], referenceAnswer: "", studentAnswer: "",
    }));
    const reply =
      '```json\n{"results":[{"id":1,"score":1,"feedback":"Correct."},' +
      '{"id":2,"score":0.5,"feedback":"Say \\"why\\" {briefly}."},{"id":3,"score":0,"feedback":"Miss';
    const parsed = parseGradingResponse(reply, items);
    expect([...parsed.keys()]).toEqual([1, 2]);
    expect(parsed.get(2)).toEqual({ id: 2, score: 0.5, feedback: 'Say "why" {briefly}.' });
  });

  it("clamps scores and ignores unknown or invalid result ids", () => {
    const items = [
      {
        id: 1,
        maxPoints: 4,
        question: "Q1",
        rubricPoints: [],
        referenceAnswer: "A",
        studentAnswer: "B",
      },
      {
        id: 2,
        maxPoints: 2,
        question: "Q2",
        rubricPoints: [],
        referenceAnswer: "A",
        studentAnswer: "A",
      },
    ];
    const parsed = parseGradingResponse(
      JSON.stringify({
        results: [
          { id: 1, score: 99, feedback: "Too high." },
          { id: 2, score: -3, feedback: "Too low." },
          { id: 99, score: 1, feedback: "Unknown id." },
          { id: "bad", score: 1, feedback: "Invalid id." },
          { id: 1, score: 0, feedback: "Duplicate id." },
        ],
      }),
      items
    );

    expect(parsed.get(1)?.score).toBe(4);
    expect(parsed.get(1)?.feedback).toBe("Correct.");
    expect(parsed.get(2)?.score).toBe(0);
    expect(parsed.has(99)).toBe(false);
  });

  it("leaves the answer ungraded without a penalty when the LLM response is invalid", async () => {
    const question = mockQuestion({
      id: 51,
      questionType: "short_answer",
      questionText: "Explain.",
      correctAnswer: "Model answer.",
      rubricPoints: ["Mentions model (1 pt)"],
      positiveMarks: "2.00",
      negativeMarks: "0.25",
    });
    generateContent.mockResolvedValue("not a grading response");

    const grades = await gradeAnswers(
      [question],
      new Map([[51, "Wrong answer."]])
    );

    expect(grades.get(51)).toEqual({
      score: 0,
      isCorrect: null,
      rubricBreakdown: null,
    });
  });

  it("forwards the ephemeral provider in memory and never exposes its key", async () => {
    const apiKey = "sk-test-secret-key-12345";
    const question = mockQuestion({
      id: 21,
      questionType: "short_answer",
      questionText: "Explain.",
      correctAnswer: "Model answer.",
      rubricPoints: ["Mentions model (1 pt)"],
      positiveMarks: "2.00",
    });
    generateContent.mockResolvedValue(
      JSON.stringify({
        results: [{ id: 21, score: 1, feedback: "Partial answer." }],
      })
    );

    const grades = await gradeAnswers(
      [question],
      new Map([[21, "Student answer."]]),
      {
        domainHint: "Subject: X | Terms: a",
        ephemeralProvider: { provider: "gemini", apiKey, model: "gemini-3.5-flash-lite" },
      }
    );

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0]?.[1]).toMatchObject({
      ephemeralProvider: { provider: "gemini", apiKey, model: "gemini-3.5-flash-lite" },
    });
    expect(generateContent.mock.calls[0]?.[0]).not.toContain(apiKey);
    expect(JSON.stringify(Array.from(grades.entries()))).not.toContain(apiKey);
  });

  it("leaves the answer ungraded and redacts the key from provider errors", async () => {
    const apiKey = "sk-test-secret-key-99999";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const question = mockQuestion({
      id: 31,
      questionType: "short_answer",
      questionText: "Explain.",
      correctAnswer: "Model answer.",
      rubricPoints: ["Mentions model (1 pt)"],
      positiveMarks: "2.00",
      negativeMarks: "0.25",
    });
    generateContent.mockRejectedValue(new Error(`Invalid API key: ${apiKey}`));

    const grades = await gradeAnswers(
      [question],
      new Map([[31, "Wrong answer."]]),
      {
        ephemeralProvider: { provider: "gemini", apiKey, model: "gemini-3.5-flash-lite" },
      }
    );

    expect(grades.get(31)).toEqual({
      score: 0,
      isCorrect: null,
      rubricBreakdown: null,
    });
    expect(JSON.stringify(Array.from(grades.entries()))).not.toContain(apiKey);
    const logged = warn.mock.calls.map((args) => args.join(" ")).join("\n");
    expect(logged).not.toContain(apiKey);
    warn.mockRestore();
  });

  it("does not call the LLM for an empty item list", async () => {
    const results = await gradeOpenEndedAnswers([], { domainHint: "Subject: X | Terms: a" });
    expect(results.size).toBe(0);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("builds a compact domain hint from the BookIdentityCard", () => {
    const hint = buildDomainHint([
      {
        title: "Designing Data-Intensive Applications",
        coreThesis: "Data systems trade consistency against availability.",
        keyTerms: [
          "replication",
          "partitioning",
          "transactions",
          "consistency",
          "availability",
          "extra-term",
        ],
        chapterMap: [],
      },
    ]);
    expect(hint).toBe(
      "Subject: Designing Data-Intensive Applications | Terms: replication, partitioning, transactions, consistency, availability"
    );
    expect(buildDomainHint([null, undefined])).toBe("");
  });
});
