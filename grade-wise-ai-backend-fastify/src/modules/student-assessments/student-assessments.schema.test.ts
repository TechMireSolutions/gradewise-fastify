import { describe, it, expect } from "vitest";
import {
  StartAssessmentSchema,
  SubmitAnswerItemSchema,
  SubmitAssessmentSchema,
  AttemptStatusParamSchema,
} from "./student-assessments.schema.js";
import { SaveGeminiKeySchema } from "../../schemas/common.js";

const GEMINI_KEY = `AIza${"a".repeat(35)}`;

describe("Student Assessments Module Schemas", () => {
  describe("StartAssessmentSchema", () => {
    it("defaults language to en if omitted", () => {
      const result = StartAssessmentSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.language).toBe("en");
      }
    });

    it("accepts valid multilingual language codes", () => {
      expect(StartAssessmentSchema.safeParse({ language: "ur" }).success).toBe(true);
      expect(StartAssessmentSchema.safeParse({ language: "ar" }).success).toBe(true);
      expect(StartAssessmentSchema.safeParse({ language: "fa" }).success).toBe(true);
    });
  });

  describe("SubmitAssessmentSchema & SubmitAnswerItemSchema", () => {
    it("validates complete assessment submission payload", () => {
      const payload = {
        attemptId: 12,
        answers: [
          { questionId: 101, answer: "Option B" },
          { questionId: 102, answer: "True" },
          { questionId: 103, answer: JSON.stringify([["A", "1"], ["B", "2"]]) },
        ],
      };
      expect(SubmitAssessmentSchema.safeParse(payload).success).toBe(true);
    });

    it("coerces null and omitted answers to empty strings", () => {
      const nullResult = SubmitAnswerItemSchema.safeParse({
        questionId: 101,
        answer: null,
      });
      expect(nullResult.success).toBe(true);
      if (nullResult.success) {
        expect(nullResult.data.answer).toBe("");
      }

      const omittedResult = SubmitAnswerItemSchema.safeParse({
        questionId: 102,
      });
      expect(omittedResult.success).toBe(true);
      if (omittedResult.success) {
        expect(omittedResult.data.answer).toBe("");
      }
    });

    it("rejects non-positive attemptId or questionId", () => {
      expect(
        SubmitAssessmentSchema.safeParse({
          attemptId: 0,
          answers: [{ questionId: 1, answer: "A" }],
        }).success
      ).toBe(false);

      expect(
        SubmitAnswerItemSchema.safeParse({
          questionId: -1,
          answer: "A",
        }).success
      ).toBe(false);
    });

    it("accepts an optional Gemini-only ephemeral grading provider object", () => {
      const result = SubmitAssessmentSchema.safeParse({
        attemptId: 12,
        answers: [{ questionId: 101, answer: "A" }],
        byok: {
          provider: "gemini",
          apiKey: "AIza-test-ephemeral-key",
        },
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.byok?.model).toBe("gemini-3.5-flash-lite");
      }
    });

    it("rejects non-Gemini or invalid ephemeral grading providers", () => {
      expect(
        SubmitAssessmentSchema.safeParse({
          attemptId: 12,
          answers: [{ questionId: 101, answer: "A" }],
          byok: {
            provider: "not-a-provider",
            apiKey: "sk-test",
            model: "gpt-4o-mini",
          },
        }).success
      ).toBe(false);

      expect(
        SubmitAssessmentSchema.safeParse({
          attemptId: 12,
          answers: [{ questionId: 101, answer: "A" }],
          byok: {
            provider: "openai",
            apiKey: "sk-test-ephemeral-key",
            model: "gpt-4o-mini",
          },
        }).success
      ).toBe(false);
    });
  });

  describe("SaveGeminiKeySchema", () => {
    it("trims and accepts a non-empty Gemini key", () => {
      const result = SaveGeminiKeySchema.safeParse({ apiKey: `  ${GEMINI_KEY}  ` });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.apiKey).toBe(GEMINI_KEY);
    });

    it("rejects empty or oversized keys", () => {
      expect(SaveGeminiKeySchema.safeParse({ apiKey: "   " }).success).toBe(false);
      expect(SaveGeminiKeySchema.safeParse({ apiKey: "x".repeat(4097) }).success).toBe(false);
    });
  });

  describe("AttemptStatusParamSchema", () => {
    it("coerces string route parameters to positive integers", () => {
      const result = AttemptStatusParamSchema.safeParse({
        assessmentId: "5",
        attemptId: "24",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.assessmentId).toBe(5);
        expect(result.data.attemptId).toBe(24);
      }
    });

    it("rejects invalid route parameter representations", () => {
      expect(
        AttemptStatusParamSchema.safeParse({
          assessmentId: "abc",
          attemptId: "24",
        }).success
      ).toBe(false);
    });
  });
});
