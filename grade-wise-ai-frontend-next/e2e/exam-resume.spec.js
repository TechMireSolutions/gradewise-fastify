import { test, expect } from "@playwright/test";

const student = { id: 1, name: "Student", email: "student@example.test", role: "student", verified: true };
const question = (id, questionType, questionText) => ({
  id, questionOrder: id, questionType, questionText, options: null, durationPerQuestion: 300,
});

test("refreshing an exam keeps answers and the server's remaining time", async ({ page, context, baseURL }) => {
  let remainingSeconds = 600;
  let submitted = null;

  await context.addCookies([{ name: "gradewise_token", value: "test", url: baseURL }]);
  await page.addInitScript((user) => {
    localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 }));
  }, student);
  await page.route(/\/api\//, async (route) => {
    const request = route.request();
    const url = request.url();
    const headers = {
      "access-control-allow-origin": baseURL,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,PUT,DELETE",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    let body = { success: true, data: {} };
    if (url.endsWith("/auth/me")) body = { success: true, user: student };
    if (url.endsWith("/start")) {
      body.data = {
        attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds,
        questions: [question(1, "short_answer", "Explain gravity."), question(2, "true_false", "Water is wet.")],
      };
    }
    if (url.endsWith("/submit")) {
      submitted = request.postDataJSON();
      body.data = { attemptId: 77, status: "completed", pendingGradingCount: 0 };
    }
    return route.fulfill({ status: 200, headers, json: body });
  });

  const start = page.getByRole("button", { name: /start assessment/i });
  await page.goto("/student/assessments/5/take");
  await start.click();
  await page.getByRole("textbox").fill("Mass attracts mass.");

  remainingSeconds = 240;
  await page.reload();
  await start.click();
  await expect(page.getByRole("textbox")).toHaveValue("Mass attracts mass.");
  await expect(page.getByRole("timer").filter({ hasText: /[34]:\d\d/ }).first()).toBeVisible();
  await expect(page.getByText(/^(9|10):\d\d$/)).toHaveCount(0);

  await page.getByRole("button", { name: /next question/i }).first().click();
  await page.getByRole("button", { name: /true/i }).click();
  await page.getByRole("button", { name: /submit exam/i }).first().click();
  await page.getByRole("button", { name: /submit now/i }).click();

  await expect.poll(() => submitted?.answers).toEqual([
    { questionId: 1, answer: "Mass attracts mass." },
    { questionId: 2, answer: "true" },
  ]);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("gradewise_exam_draft_77")))
    .toBeNull();
});
