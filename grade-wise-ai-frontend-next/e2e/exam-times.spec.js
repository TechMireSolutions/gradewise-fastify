import { test, expect } from "@playwright/test";
import { instructor, mockApi, student } from "./mock-api.js";

test.use({ timezoneId: "Asia/Karachi" });

const inSeconds = (seconds) => new Date(Date.now() + seconds * 1000).toISOString();
const exam = (id, title, opensIn, closesIn, extra = {}) => ({
  id, title, maxAttempts: 1, attemptsUsed: 0, isLocked: false, status: null, instructorName: "Sara Khan",
  questionCount: 10, durationSeconds: 600, endsAtClose: true,
  opensAt: opensIn == null ? null : inSeconds(opensIn), closesAt: closesIn == null ? null : inSeconds(closesIn),
  opensInSeconds: opensIn == null ? null : Math.max(0, opensIn), closesInSeconds: closesIn == null ? null : Math.max(0, closesIn),
  ...extra,
});

test("a student sees what to do first, what comes after it, and only open exams can be started", async ({ page, context, baseURL }) => {
  const exams = [
    exam(1, "Later", 7200, 9000), exam(2, "Running", -60, 1800), exam(3, "Missed", -7200, -3600),
    exam(4, "Any time", null, null), exam(5, "Begun", -7200, -60, { hasPendingAttempt: true, status: "pending", endsAtClose: false }),
  ];
  await mockApi({ page, context, baseURL }, (url) => (url.endsWith("/student-analytics/assessments") ? exams : undefined), student);
  await page.goto("/student/dashboard");
  await expect(page.getByText("You have an exam running.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Begun" }).getByRole("link")).toHaveAccessibleName("Resume Assessment: Begun");
  const others = page.getByRole("list", { name: "Also to take" }).getByRole("listitem");
  await expect(others).toHaveCount(3);
  await expect(others.nth(0)).toContainText("Running");
  await expect(others.nth(1)).toContainText("Any time");
  await expect(others.nth(2)).toContainText(/Later.*Opens .*closes /s);
  await expect(page.getByRole("list", { name: "Your marks" }).getByRole("listitem")).toContainText("Missed");
  await expect(page.getByRole("link", { name: /^Start Assessment: / })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Resume Assessment: Begun" })).toBeVisible();
  await expect(page.getByText("Not open yet")).toBeVisible();
  await expect(page.getByText(/^Closed .+/)).toBeVisible();
});

test("the exam page counts down, opens by itself, and tells a late student how much time is left", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) =>
    url.endsWith("/student-analytics/assessments") ? [exam(1, "Physics", 4, 304), exam(2, "Over", -60, -1)] : undefined, student);
  await page.goto("/student/assessments/1/take");
  const start = page.getByRole("button", { name: /start assessment/i });
  await expect(start).toBeDisabled();
  await expect(page.getByText("This exam is not open yet.")).toBeVisible();
  await expect(start).toBeEnabled({ timeout: 8_000 });
  await expect(page.getByText(/you have (5:00|4:5\d) instead of 10:00/)).toBeVisible();
  await page.getByLabel(/language/i).selectOption("ur");
  await expect(page.getByText(/امتحان بند ہونے کے وقت پر ختم/)).toBeVisible();

  await page.goto("/student/assessments/2/take");
  await expect(page.getByText("This exam is closed")).toBeVisible();
  await expect(start).toBeDisabled();
});

test("a teacher sets the times, is told about half and wrong ones, and gets them back when editing", async ({ page, context, baseURL }) => {
  const sent = [];
  const saved = {
    id: 5, title: "Biology", prompt: "Cells", language: "en", max_attempts: 1, revision: 1, can_edit: true, enrolled_count: 40, prepared_count: 38,
    opens_at: "2030-01-04T04:00:00.000Z", closes_at: "2030-01-04T05:00:00.000Z", ends_at_close: false,
    question_blocks: [{ id: 1, question_type: "true_false", question_count: 5, duration_per_question: 60, positive_marks: "1.00", negative_marks: "0.00" }],
  };
  await mockApi({ page, context, baseURL }, (url, request) => {
    const path = new URL(url).pathname.replace(/^\/api/, "");
    if (path === "/institutes" || path === "/assessment-templates") return [];
    if (path === "/assessment-drafts/mine") return { body: { data: null } };
    if (path === "/assessments" && request.method() === "POST") { sent.push(request.postDataJSON()); return saved; }
    if (path === "/assessments/5") { if (request.method() === "PUT") sent.push(request.postDataJSON()); return saved; }
    if (path === "/assessments") return [saved];
  }, instructor);
  await page.goto("/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells");
  await page.getByLabel("Opening date", { exact: true }).fill("2030-01-04");
  await page.getByRole("button", { name: "Create Assessment", exact: true }).click();
  await expect(page.getByLabel("Opening time", { exact: true })).toBeFocused();
  await page.getByLabel("Opening time", { exact: true }).fill("09:00");
  await page.getByLabel("Closing date", { exact: true }).fill("2030-01-04");
  await page.getByLabel("Closing time", { exact: true }).fill("08:00");
  await page.getByRole("button", { name: "Create Assessment", exact: true }).click();
  await expect(page.getByText("The closing time must come after the opening time.").first()).toBeVisible();
  await page.getByLabel("Closing time", { exact: true }).fill("09:02");
  await expect(page.getByText("nobody gets the full time")).toBeVisible();
  await page.getByLabel("Closing time", { exact: true }).fill("10:00");
  await page.getByRole("radio", { name: "Whoever has started keeps the full time" }).check();
  await page.getByRole("button", { name: "Create Assessment", exact: true }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ opensAt: "2030-01-04T04:00:00.000Z", closesAt: "2030-01-04T05:00:00.000Z", endsAtClose: false });

  await page.goto("/instructor/assessments/5");
  await expect(page.getByText("Jan 4, 2030, 09:00 AM")).toBeVisible();
  await expect(page.getByText(/^38 of 40/)).toBeVisible();
  await page.goto("/instructor/assessments/5/edit");
  await expect(page.getByLabel("Opening time", { exact: true })).toHaveValue("09:00");
  await page.getByLabel("Closing date", { exact: true }).fill("");
  await page.getByLabel("Closing time", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ opensAt: "2030-01-04T04:00:00.000Z", closesAt: null });
});
