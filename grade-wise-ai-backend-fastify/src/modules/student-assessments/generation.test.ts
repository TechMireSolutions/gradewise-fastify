import { beforeEach, describe, it, expect, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  generateContent: vi.fn(),
  failedLinks: [] as Array<{ url: string; isTemporary: boolean }>,
}));
vi.mock("../../db/index.js", () => ({
  db: { select: mocks.select, transaction: mocks.transaction },
}));
vi.mock("../../ai/generate.js", () => ({
  generateContent: mocks.generateContent,
  mapLanguageCode: () => "English",
}));
vi.mock("../config/byok.service.js", () => ({ getInstructorEphemeralProvider: async () => null }));
vi.mock("../assessments/source-store.js", () => ({ loadSourceVersions: async () => [] }));
vi.mock("../assessments/source-context.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../assessments/source-context.js")>()),
  gatherAssessmentContext: async () => ({
    assignments: [],
    failedLinks: mocks.failedLinks,
  }),
}));
vi.mock("../assessments/passages.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../assessments/passages.service.js")>()),
  loadPassages: async () => [],
}));

import { generateQuestionsForAttempt, sanitizeQuestion, studentSafeOptions } from "./generation.js";
import type { GeneratedQuestion } from "../../db/schema.js";

describe("Student Assessment Generation Helpers", () => {
  describe("sanitizeQuestion", () => {
    it("strips correctAnswer and attemptId to protect exam integrity", () => {
      const mockDbQuestion: GeneratedQuestion = {
        id: 42,
        attemptId: 999,
        questionOrder: 1,
        questionType: "multiple_choice",
        questionText: "What is the capital of France?",
        options: ["Paris", "London", "Berlin", "Madrid"],
        correctAnswer: "Paris",
        rubricPoints: ["Names the city"],
        durationPerQuestion: 60,
        wordLimit: null, passage: null,
        positiveMarks: "1.00",
        negativeMarks: "0.25",
        marking: { criteria: [{ key: "facts", weight: 100 }] },
        createdAt: new Date(),
      };

      const sanitized = sanitizeQuestion(mockDbQuestion);

      // Kept fields
      expect(sanitized.id).toBe(42);
      expect(sanitized.questionOrder).toBe(1);
      expect(sanitized.questionType).toBe("multiple_choice");
      expect(sanitized.questionText).toBe("What is the capital of France?");
      expect(sanitized.options).toEqual(["Paris", "London", "Berlin", "Madrid"]);
      expect(sanitized.durationPerQuestion).toBe(60);
      expect(sanitized.positiveMarks).toBe("1.00");
      expect(sanitized.negativeMarks).toBe("0.25");
      expect(sanitized.marking).toEqual({ criteria: [{ key: "facts", weight: 100 }] });
      expect(sanitized).not.toHaveProperty("rubricPoints");

      // Stripped sensitive fields (must NOT exist on returned object)
      expect((sanitized as Record<string, unknown>).correctAnswer).toBeUndefined();
      expect((sanitized as Record<string, unknown>).attemptId).toBeUndefined();
    });
  });

  describe("studentSafeOptions", () => {
    const columns = (rightItems: string[]) => {
      const options = studentSafeOptions({
        questionType: "matching",
        options: [JSON.stringify({ leftItems: ["France", "Japan", "Egypt"], rightItems })],
        correctAnswer: "{}",
      });
      return JSON.parse(options?.[0] ?? "{}");
    };

    it("sends the same column order whatever the correct pairing is", () => {
      const sent = columns(["Paris", "Tokyo", "Cairo"]);
      expect(sent).toEqual({
        leftItems: ["France", "Japan", "Egypt"],
        rightItems: ["Cairo", "Paris", "Tokyo"],
      });
      expect(columns(["Tokyo", "Cairo", "Paris"])).toEqual(sent);
    });
  });

  describe("generateQuestionsForAttempt", () => {
    const block = {
      id: 1,
      questionType: "short_answer",
      questionCount: 2,
      durationPerQuestion: 60,
      positiveMarks: "1.00",
      negativeMarks: "0.25",
    };
    const query = (rows: unknown[]) => {
      const chain: Record<string, unknown> = {
        then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
      };
      for (const method of ["from", "where", "orderBy", "limit", "for", "set"]) chain[method] = () => chain;
      return chain;
    };
    const input = { attemptId: 1, assessmentId: 1, language: "en" };

    let prompt = "Biology";

    beforeEach(() => {
      prompt = "Biology";
      mocks.failedLinks = [];
      vi.resetAllMocks();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      mocks.select
        .mockImplementationOnce(() => query([block]))
        .mockImplementationOnce(() => query([{ id: 1, instructorId: 2, title: "T", prompt }]));
    });

    it("fails without saving anything when the AI is unavailable", async () => {
      mocks.generateContent.mockRejectedValue(new Error("down"));
      await expect(generateQuestionsForAttempt(input)).rejects.toMatchObject({ statusCode: 503 });
      expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it.each([
      [false, 422, /not ready/],
      [true, 503, /try again/],
    ])("asks the AI nothing without instructions or a readable link (temporary: %s)", async (isTemporary, statusCode, message) => {
      prompt = " ";
      mocks.failedLinks = [{ url: "https://private.example/book.pdf", isTemporary }];
      const failure = await generateQuestionsForAttempt(input).catch((error: Error) => error);
      expect(failure).toMatchObject({ statusCode, message: expect.stringMatching(message) });
      expect(String((failure as Error).message)).not.toContain("private.example");
      expect(mocks.generateContent).not.toHaveBeenCalled();
      expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("requests only the missing questions and saves a complete exam", async () => {
      mocks.generateContent
        .mockResolvedValueOnce('{"questions":[{"question_text":"Q1?","correct_answer":"A1"}]}')
        .mockResolvedValueOnce('[{"question_text":"Q2?","correct_answer":"A2"}]');
      const values = vi.fn(async () => undefined);
      mocks.transaction.mockImplementation(async (run: (trx: unknown) => Promise<void>) => {
        const select = vi
          .fn()
          .mockImplementationOnce(() => query([{ id: 1, status: "pending" }]))
          .mockImplementationOnce(() => query([]));
        await run({ select, insert: () => ({ values }), update: () => query([]) });
      });

      await generateQuestionsForAttempt(input);

      expect(mocks.generateContent.mock.calls[1]?.[0]).toContain("- Q1?");
      expect(values).toHaveBeenCalledWith([
        expect.objectContaining({ questionOrder: 0, questionText: "Q1?" }),
        expect.objectContaining({ questionOrder: 1, questionText: "Q2?" }),
      ]);
    });
  });
});
