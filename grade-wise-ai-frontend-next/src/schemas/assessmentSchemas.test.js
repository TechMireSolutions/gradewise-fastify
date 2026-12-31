import test from "node:test";
import assert from "node:assert/strict";
import { assessmentSchema } from "./assessmentSchemas.js";

test("assessmentSchema", async (t) => {
  const validBaseBlock = {
    questionType: "multiple_choice",
    questionCount: 5,
    durationPerQuestion: 60,
    numOptions: 4,
    positiveMarks: 1,
    negativeMarks: 0.25,
  };

  await t.test("accepts valid assessment with text prompt", () => {
    const valid = {
      title: "Algorithms Midterm",
      prompt: "Focus on sorting and graph algorithms",
      language: "en",
      questionBlocks: [validBaseBlock],
    };
    const result = assessmentSchema.safeParse(valid);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.maxAttempts, 1);
  });

  await t.test("validates number of attempts between 1 and 20", () => {
    const base = {
      title: "Retryable Assessment",
      prompt: "Focus on core concepts",
      language: "en",
      questionBlocks: [validBaseBlock],
    };
    const valid = assessmentSchema.safeParse({ ...base, maxAttempts: 3 });
    assert.strictEqual(valid.success, true);
    assert.strictEqual(valid.data.maxAttempts, 3);

    assert.strictEqual(assessmentSchema.safeParse({ ...base, maxAttempts: 0 }).success, false);
    assert.strictEqual(assessmentSchema.safeParse({ ...base, maxAttempts: 21 }).success, false);
    assert.strictEqual(assessmentSchema.safeParse({ ...base, maxAttempts: 1.5 }).success, false);
  });

  await t.test("rejects resources-only payloads now that file uploads are removed", () => {
    const valid = {
      title: "Data Structures Quiz",
      selectedResources: [101, 102],
      questionBlocks: [validBaseBlock],
    };
    const result = assessmentSchema.safeParse(valid);
    assert.strictEqual(result.success, false);
  });

  await t.test("accepts valid assessment with external links without prompt", () => {
    const valid = {
      title: "Web Standards Exam",
      externalLinks: ["https://developer.mozilla.org/en-US/docs/Web"],
      questionBlocks: [validBaseBlock],
    };
    const result = assessmentSchema.safeParse(valid);
    assert.strictEqual(result.success, true);
  });

  await t.test("rejects when prompt and links are both absent (superRefine)", () => {
    const invalid = {
      title: "Incomplete Assessment",
      questionBlocks: [validBaseBlock],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(
      result.error.issues[0].message,
      /Provide AI instructions for the exam/
    );
    assert.deepStrictEqual(result.error.issues[0].path, ["prompt"]);
  });

  await t.test("rejects title shorter than 3 characters", () => {
    const invalid = {
      title: "CS",
      prompt: "Valid prompt",
      questionBlocks: [validBaseBlock],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /Title is required/);
  });

  await t.test("rejects empty questionBlocks array", () => {
    const invalid = {
      title: "Algorithms Final",
      prompt: "Comprehensive review",
      questionBlocks: [],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /At least one question block/);
  });

  await t.test("rejects question block duration less than 30 seconds", () => {
    const invalid = {
      title: "Speed Math",
      prompt: "Arithmetic test",
      questionBlocks: [
        {
          ...validBaseBlock,
          durationPerQuestion: 20,
        },
      ],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /at least 30 seconds/);
  });

  await t.test("rejects question block duration exceeding 600 seconds", () => {
    const invalid = {
      title: "Extended Essay",
      prompt: "Long answer test",
      questionBlocks: [
        {
          ...validBaseBlock,
          durationPerQuestion: 700,
        },
      ],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
  });

  await t.test("rejects negative marks deduction exceeding positive marks", () => {
    const invalid = {
      title: "Unfair Quiz",
      prompt: "Harsh penalty test",
      questionBlocks: [
        {
          ...validBaseBlock,
          positiveMarks: 1,
          negativeMarks: 2, // 2 > 1 penalty exceeds positive marks
        },
      ],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(
      result.error.issues[0].message,
      /Negative marks deduction cannot exceed positive marks/
    );
  });

  await t.test("rejects positive marks exceeding 100", () => {
    const invalid = {
      title: "Overweighted Exam",
      prompt: "High marks test",
      questionBlocks: [
        {
          ...validBaseBlock,
          positiveMarks: 150,
          negativeMarks: 1,
        },
      ],
    };
    const result = assessmentSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /cannot exceed 100/);
  });

  await t.test("enforces backend-aligned max question count (50) and max blocks (10)", () => {
    const tooManyQuestions = assessmentSchema.safeParse({
      title: "Large Block Exam",
      prompt: "Valid prompt text",
      questionBlocks: [{ ...validBaseBlock, questionCount: 51 }],
    });
    assert.strictEqual(tooManyQuestions.success, false);

    const tooManyBlocks = assessmentSchema.safeParse({
      title: "Too Many Blocks Exam",
      prompt: "Valid prompt text",
      questionBlocks: Array.from({ length: 11 }, () => validBaseBlock),
    });
    assert.strictEqual(tooManyBlocks.success, false);
  });

  await t.test("accepts RTL assessment languages (ur, ar, fa)", () => {
    for (const language of ["ur", "ar", "fa"]) {
      const result = assessmentSchema.safeParse({
        title: `Exam (${language})`,
        prompt: "Test prompt",
        language,
        questionBlocks: [validBaseBlock],
      });
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.data.language, language);
    }
  });

  const parseBlock = (block) =>
    assessmentSchema.safeParse({ title: "Block Rules", prompt: "Test prompt", questionBlocks: [block] });

  await t.test("requires numOptions for multiple choice only", () => {
    const withoutOptions = { ...validBaseBlock, numOptions: undefined };
    const result = parseBlock(withoutOptions);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /Number of options is required/);
    assert.strictEqual(parseBlock({ ...withoutOptions, questionType: "matching" }).success, true);
  });

  await t.test("rejects an unknown question type", () => {
    assert.strictEqual(parseBlock({ ...validBaseBlock, questionType: "riddle" }).success, false);
  });

  await t.test("rejects title longer than 200 characters", () => {
    const result = assessmentSchema.safeParse({
      title: "A".repeat(201),
      prompt: "Test prompt",
      questionBlocks: [validBaseBlock],
    });
    assert.strictEqual(result.success, false);
  });

  await t.test("accepts a short prompt, as the backend does", () => {
    const result = assessmentSchema.safeParse({
      title: "Optics Quiz",
      prompt: "Optics",
      questionBlocks: [validBaseBlock],
    });
    assert.strictEqual(result.success, true);
  });
});
