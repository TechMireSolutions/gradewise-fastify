import { test, expect } from "@playwright/test";
import { mockApi, student, instructor } from "./mock-api.js";

const admin = { id: 3, name: "Head of School", email: "admin@example.test", role: "admin", verified: true };
const superAdmin = { id: 4, name: "Owner", email: "owner@example.test", role: "super_admin", verified: true };
const USERS = { student, instructor, admin, super_admin: superAdmin };

/** The lowest role that may open each page. */
const PAGES = [
  ["/student/dashboard", "student"],
  ["/student/analytics", "student"],
  ["/student/assessments/5/take", "student"],
  ["/instructor/dashboard", "instructor"],
  ["/instructor/assessments", "instructor"],
  ["/instructor/assessments/create", "instructor"],
  ["/instructor/students", "instructor"],
  ["/instructor/assessments/analytics", "instructor"],
  ["/instructor/institutes", "instructor"],
  ["/instructor/analytics", "instructor"],
  ["/admin/dashboard", "admin"],
  ["/admin/institutes", "admin"],
  ["/admin/analytics", "admin"],
  ["/admin/users", "admin"],
  ["/admin/api-config", "admin"],
  ["/admin/system", "admin"],
  ["/admin/activity", "admin"],
];
const LOWEST_FIRST = ["student", "instructor", "admin", "super_admin"];
const DASHBOARD_NAMES = { student: "Student", instructor: "Instructor", admin: "Admin", super_admin: "Super Admin" };
const HOME = { student: "/student/dashboard", instructor: "/instructor/dashboard", admin: "/admin/dashboard", super_admin: "/admin/dashboard" };

const exam = {
  id: 5, title: "Physics midterm", prompt: "Forces", language: "en", max_attempts: 1, is_executed: true,
  external_links: [], question_blocks: [], instructor_name: "Head of School",
};
const colleagueExam = { ...exam, id: 6, title: "Biology quiz", instructor_name: "Sana Malik" };

/** Answers every list with nothing, and the user pages with their own shape. */
const emptyApi = (url) => {
  if (url.includes("/admin/users")) return { body: { users: [], total: 0, page: 1, limit: 10 } };
  if (url.includes("/admin/overview")) {
    return { users: { total: 0 }, assessments: { total: 0, executed: 0 }, attempts: { total: 0, completed: 0, averageScore: 0 } };
  }
  if (url.endsWith("/byok-policy")) return { instructor: "optional", student: "optional" };
  if (url.includes("/admin/activity")) return { entries: [], total: 0, page: 1, limit: 50 };
  if (url.includes("/admin/analytics")) return { completed: 0, progress: [], institutes: [], teachers: [] };
  if (/\/(assessments|students)(\?|$)/.test(url)) return [];
  return undefined;
};

for (const [rank, role] of LOWEST_FIRST.entries()) {
  test(`${role}: opens its own pages and those below, and no others`, async ({ page, context, baseURL }) => {
    test.slow();
    await mockApi({ page, context, baseURL }, emptyApi, USERS[role]);
    for (const [path, lowest] of PAGES) {
      await page.goto(path);
      const refusal = page.getByRole("heading", { name: "You cannot open this page" });
      if (rank >= LOWEST_FIRST.indexOf(lowest)) {
        await expect(page.getByRole("main").getByRole("heading", { level: 1 }).first(), path).toBeVisible();
        await expect(refusal, path).toHaveCount(0);
        await expect(page.getByRole("heading", { name: "We hit a snag" }), path).toHaveCount(0);
        await expect(page.getByText("Checking your access..."), path).toHaveCount(0);
      } else {
        await expect(refusal, path).toBeVisible();
      }
    }
  });

  test(`${role}: switches between exactly its dashboards`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockApi({ page, context, baseURL }, emptyApi, USERS[role]);
    await page.goto(HOME[role]);
    // The super admin works in the same dashboard as the admins, so it is listed once.
    const lower = LOWEST_FIRST.slice(0, rank + 1).reverse().filter((name) => role !== "super_admin" || name !== "admin");
    const accountMenu = page.getByRole("button", { name: /Account menu/ });
    if (role === "student") {
      await accountMenu.click();
      await expect(page.getByRole("menuitem")).toHaveText(["Profile", "Logout"]);
      return;
    }
    for (const dashboard of lower) {
      await accountMenu.click();
      await expect(page.getByRole("menuitem")).toHaveText([...lower.map((name) => DASHBOARD_NAMES[name]), "Profile", "Logout"]);
      await page.getByRole("menuitem", { name: DASHBOARD_NAMES[dashboard], exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${HOME[dashboard]}$`));
      await expect(accountMenu).toHaveAccessibleName(`Account menu. Dashboard: ${DASHBOARD_NAMES[dashboard]}`);
      await expect(page.getByRole("navigation", { name: "Primary" }).locator(`a[href="${HOME[dashboard]}"]`)).toBeVisible();
    }
  });
}

test("the account menu works with the keyboard and fits every width", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, emptyApi, { ...superAdmin, name: "Muhammad Abdul Rahman Siddiqui" });
  // Windows and Linux show a scrollbar of up to 17px that takes room from the page. A Mac hides it.
  for (const [width, scrollbar] of [[1024, 0], [1024, 17], [1280, 0], [1280, 17], [1440, 0]]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/admin/dashboard");
    const accountMenu = page.getByRole("button", { name: /Account menu/ });
    await expect(accountMenu).toBeVisible();
    await page.evaluate((space) => { document.documentElement.style.paddingInlineEnd = `${space}px`; }, scrollbar);
    const overflow = await page.evaluate(() => {
      const header = document.querySelector("header > div > div");
      const last = document.querySelector('header button[aria-haspopup="menu"]').getBoundingClientRect();
      const brand = document.querySelector("header a").getBoundingClientRect();
      const first = document.querySelector('nav[aria-label="Primary"] a').getBoundingClientRect();
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        end: last.right - header.getBoundingClientRect().right,
        overlap: brand.right - first.left,
      };
    });
    expect(overflow.page, `page at ${width}, scrollbar ${scrollbar}`).toBeLessThanOrEqual(0);
    expect(overflow.end, `header at ${width}, scrollbar ${scrollbar}`).toBeLessThanOrEqual(1);
    expect(overflow.overlap, `brand at ${width}, scrollbar ${scrollbar}`).toBeLessThanOrEqual(0);
  }
  const accountMenu = page.getByRole("button", { name: /Account menu/ });
  await accountMenu.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Super Admin" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(accountMenu).toBeFocused();
  await accountMenu.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  await accountMenu.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/profile$/);
  await accountMenu.press("Enter");
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Logout" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
});

test("a phone has the dashboards in its menu", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await mockApi({ page, context, baseURL }, emptyApi, admin);
  await page.goto("/admin/dashboard");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page.getByRole("group", { name: "Switch dashboard" }).getByRole("link", { name: "Instructor" }).click();
  await expect(page).toHaveURL(/\/instructor\/dashboard$/);
  await expect(page.getByRole("navigation", { name: "Mobile quick navigation" }).getByRole("link", { name: "Exams" })).toBeVisible();
});

test("an admin sees their own exams first, then every instructor's", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.includes("/instructor-analytics/assessments")) {
      const toResult = ({ id, title, instructor_name }) => ({ id, title, instructorName: instructor_name, completedCount: 1 });
      return (url.includes("scope=all") ? [exam, colleagueExam] : [exam]).map(toResult);
    }
    if (url.includes("/assessments?scope=all")) return [exam, colleagueExam];
    if (url.endsWith("/assessments")) return [exam];
    return emptyApi(url);
  }, admin);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/instructor/assessments");
  const table = page.getByRole("region", { name: "Assessments table" });
  await expect(table.getByRole("link", { name: "Physics midterm", exact: true })).toBeVisible();
  await expect(table.getByText("Biology quiz")).toHaveCount(0);

  await page.getByRole("button", { name: "All instructors" }).click();
  await expect(table.getByRole("row", { name: /Biology quiz/ })).toContainText("Sana Malik");
  await page.getByPlaceholder("Search by title or instructor...").fill("sana");
  await expect(table.getByText("Physics midterm")).toHaveCount(0);

  // The choice is kept on the analytics page.
  await table.getByRole("link", { name: "Analytics for Biology quiz" }).click();
  await expect(page.getByRole("button", { name: "All instructors" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Biology quiz/ })).toContainText("Instructor: Sana Malik");
});

test("an instructor is not offered other instructors' exams", async ({ page, context, baseURL }) => {
  const asked = [];
  await mockApi({ page, context, baseURL }, (url) => {
    asked.push(url);
    return url.endsWith("/assessments") ? [exam] : emptyApi(url);
  }, instructor);
  await page.goto("/instructor/assessments");
  await expect(page.getByRole("link", { name: "Physics midterm", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "All instructors" })).toHaveCount(0);
  expect(asked.filter((url) => url.includes("scope=all"))).toEqual([]);
});

for (const role of ["instructor", "admin", "super_admin"]) {
  test(`${role}: takes an exam as a student does`, async ({ page, context, baseURL }) => {
    const calls = [];
    await mockApi({ page, context, baseURL }, (url, request) => {
      if (request.method() === "POST") calls.push(new URL(url).pathname.replace(/^.*\/api/, ""));
      if (url.endsWith("/student-analytics/assessments")) return [{ id: 5, title: exam.title, maxAttempts: 1, attemptsUsed: 0, questionCount: 1, durationSeconds: 60 }];
      if (url.endsWith("/start")) {
        return {
          attemptId: 9, status: "pending", language: "en", durationSeconds: 60, remainingSeconds: 60, duration: 1,
          questions: [{ id: 1, question_type: "true_false", question_text: "Is force a vector?", options: ["True", "False"], duration_per_question: 60 }],
        };
      }
      if (url.endsWith("/assessments/5")) return exam;
      return emptyApi(url);
    }, USERS[role]);
    await page.goto("/instructor/assessments/5");
    await page.getByRole("button", { name: /^More actions for/ }).click();
    await page.getByRole("menuitem", { name: /^Take this exam myself/ }).click();
    await expect(page).toHaveURL(/\/student\/assessments\/5\/take$/);
    await page.getByRole("button", { name: /start/i }).click();
    await expect(page.getByText("Is force a vector?")).toBeVisible();
    expect(calls).toEqual(["/assessments/5/enrollments/me", "/taking/assessments/5/start"]);
  });
}

test("staff results are marked in the class results", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    const result = { status: "completed", totalQuestions: 1, correctAnswers: 1, percentage: 100, timeUsed: "9s", isEnrolled: true };
    if (url.endsWith("/assessment/5/students")) {
      return [
        { ...result, studentId: 1, attemptId: 1, name: "Ali", isStaff: false },
        { ...result, studentId: 2, attemptId: 2, name: "Teacher", isStaff: true },
      ];
    }
    return emptyApi(url);
  }, instructor);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/instructor/assessments/5/analytics");
  await expect(page.getByRole("row", { name: /Teacher/ })).toContainText("Staff, not in averages");
  await expect(page.getByRole("row", { name: /Ali/ })).not.toContainText("Staff");
});
