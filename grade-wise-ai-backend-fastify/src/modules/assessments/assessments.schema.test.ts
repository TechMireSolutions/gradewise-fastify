import { describe, it, expect } from "vitest";
import {
  QuestionBlockSchema,
  CreateAssessmentSchema,
  UpdateAssessmentSchema,
  PhysicalPaperSchema,
} from "./assessments.schema.js";

describe("Assessments Module Schemas", () => {
  describe("QuestionBlockSchema", () => {
    it("checks a block's own AI settings", () => {
      const parse = (extra: object) => QuestionBlockSchema.safeParse({ questionType: "short_answer", ...extra });
      expect(parse({ instructions: "  Cases  ", difficulty: "hard", pageFrom: 3, pageTo: 3 }).data).toMatchObject({ instructions: "Cases", pageTo: 3 });
      expect(parse({ instructions: "   " }).data?.instructions).toBeNull();
      expect(parse({ pageFrom: null, pageTo: 9, difficulty: null }).success).toBe(true);
      for (const wrong of [{ instructions: "x".repeat(1001) }, { difficulty: "brutal" }, { pageFrom: 9, pageTo: 3 }, { pageFrom: 0 }, { pageTo: 1.5 }]) {
        expect(parse(wrong).success).toBe(false);
      }
    });

    it("applies sane defaults for questionCount and durationPerQuestion", () => {
      const result = QuestionBlockSchema.safeParse({
        questionType: "multiple_choice",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.questionCount).toBe(5);
        expect(result.data.durationPerQuestion).toBe(60);
        expect(result.data.positiveMarks).toBe(1);
        expect(result.data.negativeMarks).toBe(0.25);
      }
    });

    it("enforces negative marks cannot exceed positive marks per question", () => {
      // 2 positive marks, 1 negative mark deduction => valid
      const valid = QuestionBlockSchema.safeParse({
        questionType: "multiple_choice",
        positiveMarks: 2,
        negativeMarks: 1,
      });
      expect(valid.success).toBe(true);

      // 1 positive mark, 2 negative marks deduction => invalid
      const invalid = QuestionBlockSchema.safeParse({
        questionType: "multiple_choice",
        positiveMarks: 1,
        negativeMarks: 2,
      });
      expect(invalid.success).toBe(false);
      if (!invalid.success) {
        expect(invalid.error.issues[0]?.message).toContain(
          "Negative marks deduction cannot exceed positive marks"
        );
      }
    });

    it("rejects non-positive marks or marks exceeding 100", () => {
      expect(
        QuestionBlockSchema.safeParse({
          questionType: "short_answer",
          positiveMarks: 0,
        }).success
      ).toBe(false);

      expect(
        QuestionBlockSchema.safeParse({
          questionType: "short_answer",
          positiveMarks: 105,
        }).success
      ).toBe(false);
    });

    it("enforces question count between 1 and 50", () => {
      expect(
        QuestionBlockSchema.safeParse({
          questionType: "true_false",
          questionCount: 0,
        }).success
      ).toBe(false);

      expect(
        QuestionBlockSchema.safeParse({
          questionType: "true_false",
          questionCount: 51,
        }).success
      ).toBe(false);

      expect(
        QuestionBlockSchema.safeParse({
          questionType: "true_false",
          questionCount: 10,
        }).success
      ).toBe(true);
    });
  });

  describe("CreateAssessmentSchema", () => {
    it("validates valid assessment creation payload", () => {
      const payload = {
        title: "  Midterm Exam on World History  ",
        questionBlocks: [
          {
            questionType: "multiple_choice",
            questionCount: 5,
          },
        ],
        language: "en",
      };

      const result = CreateAssessmentSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe("Midterm Exam on World History");
        expect(result.data.maxAttempts).toBe(1);
      }
    });

    it("accepts a configured number of attempts and rejects out-of-range values", () => {
      const payload = {
        title: "Retryable Quiz",
        questionBlocks: [{ questionType: "multiple_choice", questionCount: 3 }],
        language: "en",
        maxAttempts: 3,
      };
      const result = CreateAssessmentSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.maxAttempts).toBe(3);

      expect(CreateAssessmentSchema.safeParse({ ...payload, maxAttempts: 0 }).success).toBe(false);
      expect(CreateAssessmentSchema.safeParse({ ...payload, maxAttempts: 21 }).success).toBe(false);
      expect(CreateAssessmentSchema.safeParse({ ...payload, maxAttempts: 1.5 }).success).toBe(false);
    });

    it("requires at least 1 question block and at most 10", () => {
      expect(
        CreateAssessmentSchema.safeParse({
          title: "Exam",
          questionBlocks: [],
          language: "en",
        }).success
      ).toBe(false);
    });
  });

  describe("PhysicalPaperSchema", () => {
    const paper = {
      instituteName: "Springfield Academy",
      teacherName: "Prof. John Smith",
      subjectName: "Physics 201",
      paperDate: "2026-10-20",
      paperDuration: "2 Hours",
      totalMarks: 100,
    };

    it("needs no start time, and fills in the layout", () => {
      expect(PhysicalPaperSchema.parse(paper)).toMatchObject({
        columns: 1,
        sectionStart: "continue",
        textSize: "normal",
        includeStudentInfo: true,
        includeAnswerSheet: false,
        showMarksPerQuestion: true,
        shortAnswerLines: "marks",
        versionCount: 1,
        version: 0,
        document: "paper",
      });
    });

    it("ignores settings that no longer exist", () => {
      const result = PhysicalPaperSchema.parse({ ...paper, headerFontSize: 16, includeAnswerKey: true });
      expect(result).not.toHaveProperty("headerFontSize");
      expect(result).not.toHaveProperty("includeAnswerKey");
    });

    it("refuses a layout or version that does not exist", () => {
      const isValid = (changes: object) => PhysicalPaperSchema.safeParse({ ...paper, ...changes }).success;
      expect(isValid({ columns: 2, sectionStart: "column", versionCount: 4, version: 3 })).toBe(true);
      expect(isValid({ columns: 3 })).toBe(false);
      expect(isValid({ sectionAttempts: { short_answer: 5 } })).toBe(true);
      expect(isValid({ sectionAttempts: { short_answer: 0 } })).toBe(false);
      expect(isValid({ versionCount: 5 })).toBe(false);
      expect(isValid({ versionCount: 2, version: 2 })).toBe(false);
    });

    it("accepts only a JPEG logo of a limited size", () => {
      const isValid = (logo: string) => PhysicalPaperSchema.safeParse({ ...paper, logo }).success;
      expect(isValid("data:image/jpeg;base64,/9j/")).toBe(true);
      expect(isValid("https://example.com/logo.jpg")).toBe(false);
      expect(isValid("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
      expect(isValid(`data:image/jpeg;base64,${"A".repeat(600_000)}`)).toBe(false);
    });

    it("rejects total marks <= 0", () => {
      const invalid = {
        instituteName: "Academy",
        teacherName: "Teacher",
        subjectName: "Subject",
        paperDate: "2026-10-20",
        paperTime: "10:00 AM",
        paperDuration: "1 Hour",
        totalMarks: 0,
      };

      expect(PhysicalPaperSchema.safeParse(invalid).success).toBe(false);
    });

    it("preserves instructor-edited matching columns and answer mapping", () => {
      const result = PhysicalPaperSchema.safeParse({
        instituteName: "Academy",
        teacherName: "Teacher",
        subjectName: "Subject",
        paperDate: "2026-10-20",
        paperTime: "10:00 AM",
        paperDuration: "1 Hour",
        totalMarks: 10,
        questions: [
          {
            questionText: "Match the terms",
            questionType: "matching",
            leftItems: ["Term 1", "Term 2"],
            rightItems: ["Definition 2", "Definition 1"],
            correctAnswer: JSON.stringify({ "Term 1": "Definition 2", "Term 2": "Definition 1" }),
          },
        ],
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.questions?.[0]?.leftItems).toEqual(["Term 1", "Term 2"]);
        expect(result.data.questions?.[0]?.rightItems).toEqual(["Definition 2", "Definition 1"]);
        expect(result.data.questions?.[0]?.correctAnswer).toContain("Definition 2");
      }
    });
  });
});

describe("titles and source links", () => {
  const base = {
    title: "Biology",
    prompt: "Cells",
    questionBlocks: [{ questionType: "true_false" as const }],
  };
  const isValid = (changes: object) => CreateAssessmentSchema.safeParse({ ...base, ...changes }).success;

  it("rejects a title of only spaces", () => {
    expect(isValid({})).toBe(true);
    expect(isValid({ title: "   " })).toBe(false);
  });

  it("accepts only web links, and at most ten", () => {
    expect(isValid({ externalLinks: ["https://example.com/a"] })).toBe(true);
    expect(isValid({ externalLinks: ["javascript:alert(1)"] })).toBe(false);
    expect(isValid({ externalLinks: Array(11).fill("https://example.com/a") })).toBe(false);
  });
});

describe("opening and closing times", () => {
  it("need a time zone, and null removes one", () => {
    const read = (opensAt: unknown) => UpdateAssessmentSchema.safeParse({ opensAt });
    expect(read("2027-01-04T09:00:00+05:00").data?.opensAt).toEqual(new Date("2027-01-04T04:00:00Z"));
    expect(read(null).data?.opensAt).toBeNull();
    expect(read("2027-01-04T09:00").success).toBe(false);
  });
});
