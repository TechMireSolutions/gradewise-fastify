import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const assessment = {
  id: 5, title: "Physics midterm", prompt: "Cover chapters one to three.", language: "en", max_attempts: 1,
  is_executed: false, external_links: [],
  question_blocks: [{ id: 1, question_type: "true_false", question_count: 2, duration_per_question: 60, positive_marks: 1, negative_marks: 0 }],
};

test("a finished assessment links to its results", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/student-analytics/assessments")) {
      return [{ id: 5, title: "Physics midterm", attemptId: 77, completedAt: "2026-12-30T10:00:00Z", status: "completed", isLocked: true, maxAttempts: 1, attemptsUsed: 1, score: 8, totalMarks: 10 }];
    }
    if (url.endsWith("/student-analytics/recommendations")) return [];
  });

  await page.goto("/student/dashboard");
  await expect(page.getByText("Completed").first()).toBeVisible();
  await page.getByRole("link", { name: "View results: Physics midterm" }).click();
  await expect(page).toHaveURL(/\/student\/analytics\?attempt=77/);
  await expect(page).toHaveTitle("My Results | Gradewise AI");
});

test("a failed load shows an error with a retry, not an empty list", async ({ page, context, baseURL }) => {
  let fail = true;
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/student-analytics/assessments")) return fail ? { refusal: "The list is unavailable." } : [];
  });

  await page.goto("/student/dashboard");
  const alert = page.getByText("The list is unavailable.");
  await expect(alert.first()).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: /try again/i }).first().click();
  await expect(alert).toHaveCount(0);
});

test("students see the length and time limit before starting, in their language", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/student-analytics/assessments")) {
      return [{ id: 5, title: "Physics midterm", questionCount: 40, durationSeconds: 5400, hasPendingAttempt: false }];
    }
  });

  await page.goto("/student/assessments/5/take");
  await expect(page.getByText("1:30:00")).toBeVisible();
  await expect(page.getByText("40", { exact: true })).toBeVisible();
  await page.getByRole("combobox").first().selectOption("ur");
  await expect(page.locator("main#main-content")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("main#main-content")).toHaveAttribute("lang", "ur");
});

test("removing a student asks first", async ({ page, context, baseURL }) => {
  const removed = [];
  const respond = (url, request) => {
    if (request.method() === "DELETE") {
      removed.push(url);
      return {};
    }
    if (url.endsWith("/enrolled-students")) return [{ id: 9, name: "Sana", email: "sana@example.test", enrolledAt: "2026-12-01T00:00:00Z" }];
    if (url.endsWith("/assessments")) return [assessment];
  };
  await mockApi({ page, context, baseURL }, respond, instructor);

  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: /register/i }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: /import/i })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /enroll/i })).toBeFocused();
  await page.getByRole("button", { name: /(remove|unenroll).*sana/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /cancel/i }).click();
  expect(removed).toHaveLength(0);

  await page.getByRole("button", { name: /(remove|unenroll).*sana/i }).click();
  await dialog.getByRole("button", { name: /remove|unenroll/i }).click();
  await expect.poll(() => removed.length).toBe(1);
});

test("leaving an edited assessment asks first", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/assessments/5")) return assessment;
    if (url.endsWith("/assessments")) return [assessment];
  }, instructor);
  const list = /\/instructor\/assessments$/;

  await page.goto("/instructor/assessments/5/edit");
  const title = page.locator('input[name="title"]');
  await expect(title).toHaveValue("Physics midterm");
  await title.fill("Physics final");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(title).toHaveValue("Physics final");

  await page.getByRole("navigation").getByRole("link", { name: /assessments/i }).first().click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(list);

  await page.goto("/instructor/assessments/5/edit");
  await expect(title).toHaveValue("Physics midterm");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(list);
});

test("the browser's Back button asks before losing edits", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/assessments/5")) return assessment;
    if (url.endsWith("/assessments")) return [assessment];
  }, instructor);
  const list = /\/instructor\/assessments$/;
  const edit = /\/assessments\/5\/edit$/;
  const question = page.getByRole("dialog", { name: "Leave without saving?" });

  await page.goto("/instructor/assessments");
  await page.locator('a[href="/instructor/assessments/5"]:visible').first().click();
  await page.locator('a[href="/instructor/assessments/5/edit"]').click();
  const title = page.locator('input[name="title"]');
  await expect(title).toHaveValue("Physics midterm");
  await title.fill("Physics final");

  // Asked every time, and the edit survives.
  for (let press = 0; press < 2; press += 1) {
    await page.evaluate(() => window.history.back());
    await expect(question).toBeVisible();
    await question.getByRole("button", { name: "Keep editing" }).click();
    await expect(question).toBeHidden();
    await expect(page).toHaveURL(edit);
    await expect(title).toHaveValue("Physics final");
  }

  // Undoing the edit leaves nothing to ask about: one press goes back.
  await title.fill("Physics midterm");
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(/\/assessments\/5$/);

  await page.locator('a[href="/instructor/assessments/5/edit"]').click();
  await title.fill("Physics final");
  await page.evaluate(() => window.history.back());
  await question.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(/\/assessments\/5$/);
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(list);
});

test("a failed assessment preview can be retried", async ({ page, context, baseURL }) => {
  let fail = true;
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/assessments/5")) return fail ? { refusal: "The assessment is unavailable." } : assessment;
  }, instructor);

  await page.goto("/instructor/assessments/5/preview");
  await expect(page.getByText("The assessment is unavailable.").first()).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Physics midterm").first()).toBeVisible();
});

test("an unreachable server does not sign the user out", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, () => ({ networkError: true }));
  await page.route(/\/auth\/me$/, (route) => route.abort());
  await page.goto("/student/dashboard");
  await expect(page.getByRole("button", { name: "Try again" }).first()).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/student\/dashboard/);
});

test("the wrong role gets an explanation, not a silent redirect", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, () => []);
  await page.goto("/super-admin/users");
  await expect(page.getByRole("heading", { name: "You cannot open this page" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to my dashboard" })).toHaveAttribute("href", "/student/dashboard");
});

test("a verification link that no longer works is not shown as a success", async ({ page, baseURL }) => {
  await page.route(/\/api\//, (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": baseURL, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" },
      json: { success: true, status: "invalid_token", message: "If that email is waiting to be verified, a new link was sent." },
    })
  );
  await page.goto("/verify-email?token=old");
  await expect(page.getByRole("heading", { name: "This link does not work" })).toBeVisible();
  await page.getByLabel(/email address/i).fill("student@example.test");
  await page.getByRole("button", { name: "Send a new link" }).click();
  await expect(page.getByText(/a new link was sent/)).toBeVisible();
});
