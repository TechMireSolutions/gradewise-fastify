import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const physics = { id: 5, title: "Physics quiz", is_executed: false };
const biology = { id: 6, title: "Biology quiz", is_executed: false };
const SOURCES = ["mine", "self", "other"];

/** A small server that remembers who is enrolled: 60 students, the first of them already in. */
function createServer() {
  const students = Array.from({ length: 60 }, (_, index) => ({
    id: index + 1,
    name: `Student ${String(index + 1).padStart(2, "0")}`,
    email: `student${index + 1}@example.test`,
    createdAt: "2026-12-01T10:00:00Z",
    source: SOURCES[index % 3],
    isEnrolled: index === 0,
  }));
  const server = { students, queries: [], enrollRequests: [], failNext: false };
  const setEnrolled = (ids, isEnrolled) => students.forEach((student) => {
    if (ids.includes(student.id)) student.isEnrolled = isEnrolled;
  });

  server.respond = (rawUrl, request) => {
    const url = new URL(rawUrl);
    const query = Object.fromEntries(url.searchParams);
    const matches = students.filter(
      (student) =>
        (!query.search || `${student.name} ${student.email}`.toLowerCase().includes(query.search.toLowerCase())) &&
        (!query.source || student.source === query.source) &&
        (!query.fromAssessmentId || student.id <= 10)
    );
    if (url.pathname.endsWith("/candidates/ids")) return matches.filter((student) => !student.isEnrolled);
    if (url.pathname.endsWith("/candidates")) {
      server.queries.push(query);
      const shown = matches.filter((student) => query.status === "all" || student.isEnrolled === (query.status === "enrolled"));
      const start = (Number(query.page) - 1) * Number(query.limit);
      return {
        students: shown.slice(start, start + Number(query.limit)),
        total: shown.length,
        selectable: shown.filter((student) => !student.isEnrolled).length,
      };
    }
    if (url.pathname.endsWith("/enrollments/undo")) {
      const { studentIds } = request.postDataJSON();
      setEnrolled(studentIds, false);
      return { removed: studentIds.length, keptStarted: 0 };
    }
    if (url.pathname.endsWith("/enrollments")) {
      if (server.failNext) {
        server.failNext = false;
        return { refusal: "The server is busy." };
      }
      const { studentIds } = request.postDataJSON();
      server.enrollRequests.push(studentIds);
      setEnrolled(studentIds, true);
      return { enrolledIds: studentIds, alreadyEnrolled: 0, unavailable: 0 };
    }
    if (url.pathname.endsWith("/enrolled-students")) return students.filter((student) => student.isEnrolled);
    if (url.pathname.endsWith("/assessments")) return [physics, biology];
  };
  return server;
}

const tick = (page, name) => page.getByRole("checkbox", { name: new RegExp(name) });
const bar = (page) => page.getByRole("group", { name: "Selected students" });

test("students from several pages and searches are enrolled together, and it can be undone", async ({ page, context, baseURL }) => {
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");

  await expect(page.getByText("59 matches")).toBeVisible();
  await tick(page, "Student 02").check();
  await page.getByRole("button", { name: "Next" }).click();
  await tick(page, "Student 30").check();
  await page.getByLabel("Search students by name or email").fill("student59@");
  await expect(page.getByText("1 match", { exact: true })).toBeVisible();
  await tick(page, "Student 59").check();
  expect(server.queries.at(-1)).toMatchObject({ search: "student59@", page: "1" });

  await bar(page).getByRole("button", { name: "Review" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Remove Student 30 from the selection" }).click();
  await dialog.getByRole("button", { name: "Done" }).click();

  // Looking at who is enrolled does not lose the ticks.
  await page.getByRole("tab", { name: "Enrolled (1)" }).click();
  await page.getByRole("tab", { name: "Choose Students" }).click();
  await bar(page).getByRole("button", { name: "Enroll 2 students" }).click();

  await expect(page.getByText("2 students enrolled.")).toBeVisible();
  expect(server.enrollRequests).toEqual([[2, 59]]);
  await expect(page.getByRole("tab", { name: "Enrolled (3)" })).toBeVisible();
  await expect(bar(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Enrollment undone for 2 students.")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Enrolled (1)" })).toBeVisible();
});

test("filters combine, show as chips, and every match can be selected", async ({ page, context, baseURL }) => {
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");
  await expect(page.getByText("59 matches")).toBeVisible();

  await page.getByLabel("Enrollment", { exact: true }).selectOption("all");
  await expect(tick(page, "Student 01.*already enrolled")).toBeDisabled();
  await page.getByRole("button", { name: "Select all 59 that match" }).click();
  await expect(bar(page)).toContainText("59 selected");
  await bar(page).getByRole("button", { name: "Clear" }).click();

  const wholePage = page.getByRole("checkbox", { name: "Select this page" });
  await tick(page, "Student 02").check();
  await expect.poll(() => wholePage.evaluate((box) => box.indeterminate)).toBe(true);
  await wholePage.check();
  await expect(bar(page)).toContainText("24 selected");

  await page.getByLabel("How they joined").selectOption("self");
  await page.getByLabel("Past assessment").selectOption({ label: "Biology quiz" });
  await page.getByLabel("Registered", { exact: true }).selectOption("7");
  await expect(page.getByText("3 matches")).toBeVisible();
  const query = server.queries.at(-1);
  expect(query).toMatchObject({ status: "all", source: "self", fromAssessmentId: "6" });
  expect(Date.parse(query.registeredFrom)).toBeLessThan(Date.now());

  await page.getByRole("button", { name: "Remove filter: In Biology quiz" }).click();
  await expect(page.getByText("20 matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("59 matches")).toBeVisible();
  await expect(bar(page)).toContainText("24 selected");
});

test("a failed enrollment keeps the ticks, using only the keyboard", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.failNext = true;
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");

  await tick(page, "Student 02").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  const enroll = bar(page).getByRole("button", { name: "Enroll 2 students" });
  await enroll.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "The server is busy." })).toBeVisible();
  await enroll.press("Enter");
  await expect(page.getByText("2 students enrolled.")).toBeVisible();
  expect(server.enrollRequests).toEqual([[2, 3]]);
});

test("the Students page enrolls into the chosen assessment, without overflow on a phone", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: /enroll/i }).click();
  await tick(page, "Student 02").check();
  await expect(bar(page)).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByLabel("Assessment to enroll into").selectOption({ label: "Biology quiz" });
  await expect(bar(page)).toHaveCount(0);
  await tick(page, "Student 03").check();
  const [request] = await Promise.all([
    page.waitForRequest((sent) => sent.url().endsWith("/enrollments")),
    bar(page).getByRole("button", { name: "Enroll 1 student" }).click(),
  ]);
  expect(new URL(request.url()).pathname).toContain("/assessments/6/enrollments");
});

test("a list that fails to load can be retried", async ({ page, context, baseURL }) => {
  const server = createServer();
  let isDown = true;
  await mockApi({ page, context, baseURL }, (url, request) =>
    isDown && url.includes("/candidates") ? { refusal: "Students are unavailable." } : server.respond(url, request), instructor);
  await page.goto("/instructor/assessments/5/enroll");
  await expect(page.getByText("Students are unavailable.")).toBeVisible({ timeout: 15_000 });
  isDown = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("59 matches")).toBeVisible();
});
