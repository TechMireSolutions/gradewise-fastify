import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const students = [
  { studentId: 9, attemptId: 1, name: "Hina Ali", status: "completed", percentage: 26, score: "5.25", totalMarks: 20, totalQuestions: 20, correctAnswers: 7, timeUsed: "16m 32s" },
  { studentId: 10, attemptId: null, name: "Sana Ali", status: null, percentage: null },
];
const answers = (name) => ({
  language: "en",
  report: {
    assessment: { title: "Ethics", teacherName: "Sara Khan", instituteName: "City School" },
    student: { name, signInName: "CITY-9", className: "9-A", rollNumber: "9" },
    result: {
      questions: 20, correct: 7, partial: 0, wrong: 11, blank: 2, grading: 0, marksEarned: 8, marksLost: 2.75, totalMarks: 20,
      score: 5.25, percentage: 26.25, isPassed: null, startedAt: "2027-01-01T10:00:00Z", completedAt: "2027-01-01T10:16:32Z",
    },
    comparison: { rank: 7, rankedCount: 9, classAverage: 51.2, highest: 78 },
  },
  questions: [{ questionId: 1, questionText: "Is honesty a virtue?", questionType: "true_false", options: ["True", "False"], studentAnswer: "True", correctAnswer: "True", isCorrect: true, score: "1", positiveMarks: "1" }],
});

test("a teacher reads a student's result and downloads it as a PDF", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/instructor-analytics/assessments")) return [{ id: 5, title: "Ethics", completedCount: 1, attemptCount: 1 }];
    if (url.endsWith("/assessment/5/students")) return students;
    if (url.endsWith("/student/9/questions")) return answers("Hina Ali");
  }, instructor);
  const download = async (button) => {
    const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
    return file.suggestedFilename();
  };

  await page.goto("/instructor/assessments/5/analytics");
  const table = page.getByRole("region", { name: "Student results table" });
  await expect(table.getByText("5.25 / 20 marks")).toBeVisible();
  // Nothing to download before the exam is handed in.
  await expect(table.getByRole("button", { name: /^Download the report/ })).toHaveCount(1);
  expect(await download(table.getByRole("button", { name: "Download the report of Hina Ali as PDF" }))).toBe("Gradewise_Report_Ethics_Hina_Ali.pdf");
  // A download from the table does not open the answers.
  await expect(page.getByRole("heading", { name: "Answers by Hina Ali" })).toHaveCount(0);

  await table.getByRole("button", { name: "View Answers of Hina Ali" }).click();
  await expect(page.getByRole("region", { name: "Details" })).toContainText("City School");
  await expect(page.getByRole("region", { name: "How the marks came about" })).toContainText("2.75");
  await expect(page.getByRole("region", { name: "Comparison with the class" })).toContainText("7 / 9");
  expect(await download(page.getByRole("button", { name: "Download PDF" }))).toBe("Gradewise_Report_Ethics_Hina_Ali.pdf");
});
