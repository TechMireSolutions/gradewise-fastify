import { test, expect } from "@playwright/test";

const student = { id: 1, name: "Student", email: "student@example.test", role: "student", verified: true };
const question = (id, questionType, questionText) => ({
  id, questionOrder: id, questionType, questionText, options: null, durationPerQuestion: 300,
});

/**
 * Signs a student in and answers every API call with the data `respond(url,
 * request)` returns, or fails it for `{ networkError: true }` / `{ refusal: "…" }`.
 */
async function mockStudentApi({ page, context, baseURL }, respond) {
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
    if (url.endsWith("/auth/me")) {
      return route.fulfill({ status: 200, headers, json: { success: true, user: student } });
    }
    const data = respond(url, request) ?? {};
    if (data.networkError) return route.abort("connectionfailed");
    if (data.refusal) {
      return route.fulfill({ status: 400, headers, json: { success: false, message: data.refusal } });
    }
    return route.fulfill({ status: 200, headers, json: { success: true, data } });
  });
}

test("refreshing an exam keeps answers and the server's remaining time", async ({ page, context, baseURL }) => {
  let remainingSeconds = 600;
  let submitted = null;

  await mockStudentApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/start")) {
      return {
        attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds,
        questions: [question(1, "short_answer", "Explain gravity."), question(2, "true_false", "Water is wet.")],
      };
    }
    if (url.endsWith("/submit")) {
      submitted = request.postDataJSON();
      return { attemptId: 77, status: "completed", pendingGradingCount: 0 };
    }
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

for (const leaveBy of ["submitting", "going back"]) {
  test(`a second exam starts fresh after ${leaveBy} the first`, async ({ page, context, baseURL }) => {
    await mockStudentApi({ page, context, baseURL }, (url) => {
      if (url.endsWith("/student-analytics/assessments")) {
        return [5, 6].map((id) => ({ id, title: `Exam ${id}`, maxAttempts: 1, attemptsUsed: 0, isLocked: false, status: null }));
      }
      const examId = url.match(/assessments\/(\d+)\/start$/)?.[1];
      if (examId) {
        return {
          attemptId: Number(examId), status: "pending", language: "en", durationSeconds: 600, remainingSeconds: 600,
          questions: [question(Number(examId), "true_false", `Question of exam ${examId}`)],
        };
      }
      if (url.endsWith("/submit")) return { attemptId: 5, status: "completed", pendingGradingCount: 0 };
    });
    const openExam = (id) => page.locator(`a[href="/student/assessments/${id}/take"]`).first().click();
    const start = page.getByRole("button", { name: /start assessment/i });

    await page.goto("/student/dashboard");
    await openExam(5);
    await start.click();
    await expect(page.getByText("Question of exam 5")).toBeVisible();

    if (leaveBy === "submitting") {
      await page.getByRole("button", { name: /submit exam/i }).first().click();
      await page.getByRole("button", { name: /submit now/i }).click();
    } else {
      await page.goBack();
    }
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await openExam(6);
    await start.click();
    await expect(page.getByText("Question of exam 6")).toBeVisible();
    await expect(page.getByText("Question of exam 5")).toHaveCount(0);
  });
}

for (const [name, lastReply] of [
  ["is accepted", { attemptId: 77, status: "completed", pendingGradingCount: 0 }],
  ["is refused", { refusal: "The exam time limit has expired." }],
]) {
  test(`time running out during a network failure retries until the exam ${name}`, async ({ page, context, baseURL }) => {
    const sent = [];
    await mockStudentApi({ page, context, baseURL }, (url, request) => {
      if (url.endsWith("/start")) {
        return {
          attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds: 3,
          questions: [question(1, "short_answer", "Explain gravity.")],
        };
      }
      if (url.endsWith("/submit")) {
        sent.push(request.postDataJSON().answers);
        return sent.length < 3 ? { networkError: true } : lastReply;
      }
    });

    await page.goto("/student/assessments/5/take");
    await page.getByRole("button", { name: /start assessment/i }).click();
    await page.getByRole("textbox").fill("Mass attracts mass.");
    await expect(page.getByText(/we are trying again/i)).toBeVisible();

    if (lastReply.refusal) await expect(page.getByText(lastReply.refusal)).toBeVisible({ timeout: 15_000 });
    else await expect(page).toHaveURL(/\/student\/dashboard/, { timeout: 15_000 });

    await page.waitForTimeout(3_000);
    expect(sent).toEqual(Array(3).fill([{ questionId: 1, answer: "Mass attracts mass." }]));
  });
}

test("signing in again returns the student to their exam", async ({ page, context, baseURL }) => {
  await page.addInitScript((user) => {
    localStorage.setItem("gradewise_remembered_accounts", JSON.stringify([user]));
  }, student);
  await page.goto("/student/assessments/5/take");
  await expect(page).toHaveURL(/\/login\?next=/);

  await mockStudentApi({ page, context, baseURL }, () => ({}));
  await page.route(/\/auth\/remembered-login$/, (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "access-control-allow-origin": baseURL,
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "content-type",
      },
      json: { success: true, user: student },
    })
  );
  await page.getByText(student.email).click();
  await expect(page).toHaveURL(/\/student\/assessments\/5\/take/);
  await expect(page.getByRole("button", { name: /start assessment/i })).toBeVisible();
});
