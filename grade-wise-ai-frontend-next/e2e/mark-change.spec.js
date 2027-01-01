import { test, expect } from "@playwright/test";
import { instructor, mockApi, student } from "./mock-api.js";

const criteria = (facts, examples) => [
  { key: "facts", criterion: "Correct facts", status: "partial", marks: facts, maxMarks: 1.2 },
  { criterion: "Use of examples", status: "partial", marks: examples, maxMarks: 0.8 },
];
const criteriaToMark = [{ key: "facts", criterion: "Correct facts", maxMarks: 1.2 }, { criterion: "Use of examples", maxMarks: 0.8 }];

/** An exam of two questions whose marks follow what is saved. */
async function openAnswers({ page, context, baseURL }, { canChangeMarks = true, refuse = false } = {}) {
  const sent = [];
  const marks = { 1: [0.5, 0], 2: 0 };
  const changes = { 1: [], 2: [] };
  const total = () => marks[1][0] + marks[1][1] + marks[2];
  const question = (id, own) => ({
    questionId: id, questionText: `Question ${id}?`, questionType: "short_answer", correctAnswer: "Because", studentAnswer: "So", isCorrect: false,
    positiveMarks: "2", criteriaToMark: [], markChanges: changes[id], teacherMark: changes[id][0] ? { reason: changes[id][0].reason } : null, ...own,
  });
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (request.method() === "PUT") {
      if (refuse) return { refusal: "In your institute, only its owner and admins change marks.", status: 403 };
      const body = request.postDataJSON();
      const id = Number(url.match(/attempts\/31\/questions\/(\d)\/mark$/)[1]);
      sent.push({ id, body });
      changes[id] = [{ score: "1.5", previousScore: "0.50", reason: body.reason ?? null, changedAt: `2027-01-01T10:0${sent.length}:00Z`, changedBy: "Sara Khan" }, ...changes[id]];
      marks[id] = body.criteria ?? body.score;
      return {};
    }
    if (url.endsWith("/instructor-analytics/assessments")) return [{ id: 5, title: "Ethics", completedCount: 1, attemptCount: 1 }];
    if (url.endsWith("/assessment/5/students")) {
      return [{ studentId: 9, attemptId: 31, name: "Hina Ali", status: "completed", percentage: (total() / 4) * 100, score: String(total()), totalMarks: 4, totalQuestions: 2, correctAnswers: 0 }];
    }
    if (url.endsWith("/student/9/questions")) {
      const [facts, examples] = marks[1];
      return {
        attemptId: 31, language: "en", canChangeMarks,
        questions: [
          question(1, { score: String(facts + examples), criteriaToMark, rubricBreakdown: { awardedScore: facts + examples, maxScore: 2, criteria: criteria(facts, examples) } }),
          question(2, { score: String(marks[2]), isCorrect: marks[2] === 2 }),
        ],
      };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5/analytics");
  await page.getByRole("button", { name: "View Answers of Hina Ali" }).first().click();
  await expect(page.getByRole("article", { name: "Question 1" })).toBeVisible();
  return sent;
}

test("a teacher changes the marks of each criterion, and the total follows", async ({ page, context, baseURL }) => {
  const sent = await openAnswers({ page, context, baseURL });
  await page.getByRole("button", { name: "Change the mark of question 1" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Correct facts")).toHaveValue("0.5");
  await dialog.getByLabel("Use of examples").fill("0.9");
  await dialog.getByRole("button", { name: "Save mark" }).click();
  await expect(dialog.getByText("Enter a mark from 0 to 0.8, with at most two decimals")).toBeVisible();
  expect(sent).toHaveLength(0);

  await dialog.getByLabel("Correct facts").fill("1");
  await dialog.getByLabel("Use of examples").fill("0,5");
  await dialog.getByLabel("Reason (optional)").fill("The example is right.");
  await dialog.getByRole("button", { name: "Save mark" }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toEqual([{ id: 1, body: { criteria: [1, 0.5], reason: "The example is right." } }]);
  const first = page.getByRole("article", { name: "Question 1" });
  await expect(first.getByText("1.5 / 2 pts").first()).toBeVisible();
  await expect(first.getByRole("region", { name: "Mark changes of question 1" })).toContainText("0.5 to 1.5, by Sara Khan");
  await expect(first.getByRole("region", { name: "Mark changes of question 1" })).toContainText("The example is right.");
  await expect(page.getByRole("region", { name: "Student results table" }).getByText("1.5 / 4 marks")).toBeVisible();
});

test("a question without criteria takes one mark", async ({ page, context, baseURL }) => {
  const sent = await openAnswers({ page, context, baseURL });
  await page.getByRole("button", { name: "Change the mark of question 2" }).click();
  await page.getByRole("dialog").getByLabel("Mark", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Save mark" }).click();
  await expect(page.getByRole("article", { name: "Question 2" }).getByText("Correct", { exact: true })).toBeVisible();
  expect(sent).toEqual([{ id: 2, body: { score: 2 } }]);
});

test("a refusal stays in the dialog, and whoever may not change marks gets no button", async ({ page, context, baseURL }) => {
  await openAnswers({ page, context, baseURL }, { refuse: true });
  await page.getByRole("button", { name: "Change the mark of question 2" }).click();
  await page.getByRole("button", { name: "Save mark" }).click();
  await expect(page.getByRole("dialog").getByText("only its owner and admins change marks")).toBeVisible();

  await page.unrouteAll();
  await openAnswers({ page, context, baseURL }, { canChangeMarks: false });
  await expect(page.getByRole("button", { name: /^Change the mark/ })).toHaveCount(0);
});

test("the student sees that the teacher marked the answer, and why", async ({ page, context, baseURL }) => {
  const result = (questionId, own) => ({
    questionId, questionText: `Question ${questionId}?`, questionType: "short_answer", options: null, maxScore: 2, studentAnswer: "So", correctAnswer: "Because",
    isCorrect: false, score: "1.50", rubricPoints: [], rubricBreakdown: null, teacherMark: null, ...own,
  });
  await mockApi({ page, context, baseURL }, (url) => {
    if (/\/submissions\/31/.test(url)) {
      return {
        attemptId: 31, score: "3", scorePercentage: 75, totalQuestionsCount: 2, correctAnswersCount: 0, pendingGradingCount: 0, totalPossibleMarks: 4,
        status: "completed", language: "en", report: null, results: [result(1, { teacherMark: { reason: "The example is right." } }), result(2)],
      };
    }
    if (url.includes("/student-analytics/")) return [];
  }, student);
  await page.goto("/student/analytics?attempt=31");
  const first = page.getByRole("article", { name: "Question 1" });
  await expect(first).toContainText("Marked by your teacher");
  await expect(first).toContainText("The example is right.");
  await expect(page.getByRole("article", { name: "Question 2" })).not.toContainText("Marked by your teacher");
});
