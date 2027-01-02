import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { instructor, mockApi, student } from "./mock-api.js";

const criteria = [{ key: "facts", weight: 60 }, { name: "Use of examples", weight: 40 }];
const row = (id, question_type, marking) => ({
  id, question_type, question_count: 2, duration_per_question: 60, positive_marks: "2.00", negative_marks: "0.50", marking,
});
const assessment = {
  id: 5, title: "Physics midterm", prompt: "Cover chapters one to three.", language: "en", max_attempts: 1, is_executed: false,
  external_links: [], question_blocks: [row(1, "short_answer", { criteria }), row(2, "matching", null), row(3, "short_answer", null)],
};

async function openForm({ page, context, baseURL }, path) {
  const saved = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (["POST", "PUT"].includes(request.method()) && /\/assessments(\/5)?$/.test(url)) saved.push(request.postDataJSON());
    if (url.endsWith("/assessments/5")) return assessment;
    if (url.endsWith("/assessments")) return request.method() === "POST" ? assessment : [assessment];
  }, instructor);
  await page.goto(path);
  return saved;
}
const marking = (page, number) => page.getByRole("group", { name: `Marking for block ${number}` });

test("a teacher sets how a new block is marked", async ({ page, context, baseURL }) => {
  const saved = await openForm({ page, context, baseURL }, "/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells");
  await openMore(page, 1);
  const block = marking(page, 1);
  await expect(block.getByText("random guessing gains nothing")).toBeVisible();

  await page.locator("#questionType-0").selectOption("fill_in_the_blank");
  await expect(block.getByText("so this has no effect here")).toBeVisible();
  await block.getByLabel("Accepted answers").selectOption("no");
  await expect(block.getByText("spelling does")).toBeVisible();

  await page.locator("#questionType-0").selectOption("short_answer");
  await expect(block.getByText("Total 100%")).toBeVisible();
  await block.getByLabel("Criterion 2", { exact: true }).fill("Use of examples");
  await block.getByRole("button", { name: "Remove criterion 3" }).click();
  await expect(block.getByText("Total 80%")).toBeVisible();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(block.getByText("The weights must add up to 100%. They are 80% now.")).toBeVisible();
  expect(saved).toHaveLength(0);

  await block.getByRole("button", { name: "Share equally" }).click();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].questionBlocks[0].marking).toEqual({ criteria: [{ key: "facts", weight: 50 }, { name: "Use of examples", weight: 50 }] });
});

test("saved rules are shown, and older blocks keep theirs until they are changed", async ({ page, context, baseURL }) => {
  const saved = await openForm({ page, context, baseURL }, "/instructor/assessments/5/edit");
  for (const number of [1, 2, 3]) await openMore(page, number);
  await expect(marking(page, 1).getByLabel("Criterion 2", { exact: true })).toHaveValue("Use of examples");
  await expect(marking(page, 2).getByLabel("Marks for matching")).toHaveValue("no");
  await marking(page, 3).getByRole("button", { name: "Set criteria" }).click();
  await expect(marking(page, 3).getByLabel("Criterion 1", { exact: true })).toHaveValue("Correct facts");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].questionBlocks.map((block) => block.marking)).toEqual([
    { criteria },
    null,
    { criteria: [{ key: "facts", weight: 50 }, { key: "explanation", weight: 30 }, { key: "terms", weight: 20 }] },
  ]);
});

test("a student sees the rules before and during the exam", async ({ page, context, baseURL }) => {
  const rule = (questionType, own) => ({ questionType, questionCount: 2, positiveMarks: "2.00", negativeMarks: "0.50", marking: null, ...own });
  const rules = [rule("multiple_choice"), rule("matching", { marking: { perPair: true } }), rule("short_answer", { marking: { criteria } })];
  const question = (id, own) => ({ id, questionOrder: id, questionText: `Question ${id}?`, options: null, durationPerQuestion: 300, ...own });
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/student-analytics/assessments")) {
      return [{ id: 5, title: "Physics", maxAttempts: 1, attemptsUsed: 0, isLocked: false, status: null, questionCount: 6, durationSeconds: 600, markingRules: rules }];
    }
    if (url.endsWith("/start")) {
      return {
        attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds: 600,
        questions: [question(1, { ...rules[0], options: ["a", "b"] }), question(2, rules[2])],
      };
    }
  }, student);

  await page.goto("/student/assessments/5/take");
  const section = page.getByRole("region", { name: "How you will be marked" });
  await expect(section.getByRole("listitem").filter({ hasText: "Multiple choice" })).toContainText("Wrong answer:−0.5");
  await expect(section).toContainText("You get marks for each correct pair.");
  await expect(section).toContainText("Use of examples40%");
  await page.getByLabel(/language/i).selectOption("ur");
  await expect(page.getByRole("region", { name: "آپ کو نمبر کیسے ملیں گے" })).toContainText("درست معلومات");
  await page.getByLabel(/زبان|language/i).first().selectOption("en");

  await page.getByRole("button", { name: /start assessment/i }).click();
  await expect(page.getByText("−0.5")).toBeVisible();
  await page.getByRole("button", { name: /next question/i }).first().click();
  await expect(page.getByText("Your answer is marked on:")).toBeVisible();
  // The AI's marks are never taken away again.
  await expect(page.getByText("−0.5")).toHaveCount(0);
});

test("the results show the marks of each criterion and the correct pairs", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/instructor-analytics/assessments")) return [{ id: 5, title: "Ethics", completedCount: 1, attemptCount: 1 }];
    if (url.endsWith("/assessment/5/students")) {
      return [{ studentId: 9, attemptId: 1, name: "Hina Ali", status: "completed", percentage: 50, score: "2", totalMarks: 4, totalQuestions: 2, correctAnswers: 0 }];
    }
    if (url.endsWith("/student/9/questions")) {
      return {
        language: "en",
        questions: [
          {
            questionId: 1, questionType: "short_answer", questionText: "Why?", correctAnswer: "Because", studentAnswer: "So", isCorrect: false, score: "1.2",
            positiveMarks: "2", rubricPoints: ["Names the cause"],
            rubricBreakdown: {
              awardedScore: 1.2, maxScore: 2, feedback: "Add an example.",
              criteria: [
                { key: "facts", criterion: "Correct facts", status: "met", marks: 1.2, maxMarks: 1.2 },
                { criterion: "Use of examples", description: "Gives one real example", status: "missed", marks: 0, maxMarks: 0.8 },
              ],
            },
          },
          { questionId: 2, questionType: "matching", questionText: "Match", correctAnswer: '[["a","1"],["b","2"]]', studentAnswer: '[["a","1"],["b","3"]]', isCorrect: false, score: "1", positiveMarks: "2" },
        ],
      };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5/analytics");
  await page.getByRole("button", { name: "View Answers of Hina Ali" }).first().click();
  const grading = page.getByRole("region", { name: "Rubric grading" });
  await expect(grading.getByRole("listitem").filter({ hasText: "Use of examples" })).toContainText("0 / 0.8");
  await expect(grading).toContainText("Gives one real example");
  await expect(grading).toContainText("Names the cause");
  await expect(page.getByText("1 of 2 pairs correct")).toBeVisible();
});
