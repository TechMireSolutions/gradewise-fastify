import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { instructor, mockApi, student } from "./mock-api.js";

const admin = { id: 3, name: "Head of School", email: "admin@example.test", role: "admin", verified: true };
const superAdmin = { ...admin, id: 4, role: "super_admin" };
const figures = (average, passRate = null, completed = 2, extra = {}) => ({ completed, studentCount: 2, grading: 0, average, passRate, ...extra });
const progress = [
  { month: "2026-10", average: 48, completed: 12 },
  { month: "2026-11", average: 55.5, completed: 20 },
  { month: "2027-01", average: 71, completed: 9 },
];
const school = {
  id: 7, name: "City School", code: "CITY", role: "owner", canManage: true, isOwner: true, canCreateAssessments: true, endsAtClose: true,
  aiKey: { hasGeminiApiKey: true, problem: null, problemAt: null },
  settings: { teacherStudentAccess: "institute", teachersCanCreate: true, teachersCanChangeMarks: true, adminAssessmentAccess: "edit", allowsPrivateUse: false, endsAtClose: true },
};
const report = {
  student: { name: "Bilal", signInName: "CITY-1" }, ...figures(62.5, 50, 4),
  results: [
    { attemptId: 81, assessmentId: 5, title: "Biology", examTitle: null, instructorName: "Sara", instituteName: "City School", completedAt: "2027-01-04T10:00:00Z", percentage: 85, passPercent: 40, isPassed: true, isGrading: false },
    { attemptId: 80, assessmentId: 6, title: "Maths", examTitle: null, instructorName: "Ali", instituteName: null, completedAt: "2026-12-04T10:00:00Z", percentage: 40, passPercent: null, isPassed: null, isGrading: false },
  ],
  toStudy: [{ assessmentId: 6, title: "Maths", percentage: 40 }],
};
const exam = {
  id: 3, title: "Mid-Term", instituteId: 7, instituteName: "City School", instructorId: null, instructorName: null, isReleased: true, isFinal: true, isPassed: true,
  score: 17, totalMarks: 20, percentage: 85, rank: 2, rankedCount: 30, classAverage: 55.5,
  subjects: [{ id: 5, title: "Biology", state: "done", score: 17, totalMarks: 20, isPassed: true, passPercent: 40 }],
};

/** Answers by path, and keeps the query of every request. */
function serve(answers) {
  const asked = [];
  const respond = (rawUrl) => {
    const { pathname, search } = new URL(rawUrl);
    const path = pathname.replace(/^\/api/, "");
    asked.push(path + search);
    return answers[path];
  };
  return { asked, respond };
}

test("a student sees their average and progress, by source, and saves a report card", async ({ page, context, baseURL }) => {
  const finished = (id, title, whose) => ({ id, title, status: "completed", completedAt: "2027-01-04T10:00:00Z", attemptId: 75 + id, maxAttempts: 1, attemptsUsed: 1, isLocked: true, isReady: true, ...whose });
  const { asked, respond } = serve({
    "/student-analytics/assessments": [
      finished(5, "Biology", { instituteId: 7, instituteName: "City School", instructorId: 11, instructorName: "Sara" }),
      finished(6, "Maths", { instituteId: null, instituteName: null, instructorId: 12, instructorName: "Ali" }),
    ],
    "/student-analytics/report": report,
    "/student-analytics/exams": [exam],
  });
  await mockApi({ page, context, baseURL }, respond, student);
  await page.goto("/student/dashboard");
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(page.getByText("62.5%").first()).toBeVisible();
  await page.getByRole("link", { name: "All results" }).click();

  await expect(page).toHaveURL(/\/student\/analytics$/);
  const chart = page.getByRole("group", { name: "Your results" });
  await chart.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(chart.getByRole("status")).toContainText("Biology");
  await page.keyboard.press("ArrowLeft");
  await expect(chart.getByRole("status")).toContainText("40%");
  await expect(page.getByRole("heading", { name: "What to study next" })).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report card" }).click()]);
  expect(download.suggestedFilename()).toBe("Report_Card_Bilal.pdf");

  await page.getByLabel("Show exams of").selectOption({ label: "Ali" });
  await expect(page.getByRole("list", { name: "Subjects of Mid-Term" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Biology" })).toHaveCount(0);
  expect(asked).toContain("/student-analytics/report?source=teacher-12");
});

test("a teacher sees who needs help, and narrows it to one institute", async ({ page, context, baseURL }) => {
  const { asked, respond } = serve({
    "/institutes": [school],
    "/assessments": [],
    "/instructor-analytics/summary": {
      ...figures(61.67, 66.7, 41), progress,
      needingHelp: [{ id: 31, name: "Bilal", signInName: "CITY-1", className: "9-A", ...figures(35) }],
      weakest: [{ assessmentId: 5, title: "Biology", questionType: "short_answer", questions: 40, percentage: 31.5 }],
      classes: [{ id: 21, name: "9-A", schoolYear: "2026-27", instituteName: "City School", ...figures(58) }],
      assessments: [{ id: 5, title: "Biology", examTitle: "Mid-Term", teacherName: "Teacher", instituteName: "City School", ...figures(58) }],
    },
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/dashboard");
  await page.getByRole("link", { name: "All analytics" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Students who may need help" }).getByRole("row", { name: /Bilal/ })).toContainText("35%");
  await expect(page.getByRole("region", { name: "Where students lose marks" })).toContainText("Short Answer");
  await page.getByText("Show as a table").click();
  await expect(page.getByRole("row", { name: /Nov 2026/ })).toContainText("55.5%");
  await page.getByLabel("Assessments", { exact: true }).selectOption({ label: "City School" });
  await page.getByLabel("Period").selectOption({ label: "Last 90 days" });
  await expect.poll(() => asked).toContain("/instructor-analytics/summary?source=institute-7&period=90d");
  await page.getByRole("region", { name: "By assessment" }).getByRole("link", { name: "Biology" }).click();
  await expect(page).toHaveURL(/\/instructor\/assessments\/5\/analytics/);
});

test("an owner compares classes and teachers, and opens a report card", async ({ page, context, baseURL }) => {
  const students = Array.from({ length: 12 }, (_, index) => ({ id: 31 + index, name: `Student ${index + 1}`, signInName: `CITY-${index + 1}`, className: "9-A", ...figures(50 + index) }));
  const { asked, respond } = serve({
    "/institutes": [school],
    "/institutes/7": school,
    "/institutes/7/classes": [{ id: 21, name: "9-A", schoolYear: "2026-27", studentCount: 12, teachers: [] }],
    "/institutes/7/analytics": {
      ...figures(64, 70, 41, { grading: 1 }), progress, students,
      exams: [{ id: 3, title: "Mid-Term", subjects: 2, students: 30, average: 55.5, passed: 20, failed: 10, isFinal: true }],
      classes: [{ id: 21, name: "9-A", schoolYear: "2026-27", ...figures(64) }],
      teachers: [{ id: 11, name: "Sara Khan", ...figures(64) }],
      assessments: [{ id: 5, title: "Biology", examTitle: "Mid-Term", teacherName: "Sara Khan", instituteName: "City School", ...figures(64) }],
    },
    "/institutes/7/analytics/students/42": { ...report, exams: [exam] },
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=analytics");
  await expect(page.getByText("1 result is still being graded")).toBeVisible();
  await expect(page.getByRole("region", { name: "By teacher" })).toContainText("Sara Khan");

  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download By student as CSV" }).click()]);
  const text = await readFile(await csv.path(), "utf8");
  expect(text.split("\n")).toHaveLength(13);
  expect(text).toContain("Student 12 (CITY-12),9-A,2,61,");

  await page.getByRole("searchbox", { name: "Search in By student" }).fill("CITY-12");
  await page.getByRole("button", { name: "Open the report card of Student 12" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("region", { name: "Exams" })).toContainText("85% (17 / 20), rank 2 of 30");
  const [card] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Download report card" }).click()]);
  expect(card.suggestedFilename()).toBe("Report_Card_Bilal.pdf");
  await page.keyboard.press("Escape");
  await page.getByLabel("Class", { exact: true }).selectOption({ label: "9-A, 2026-27" });
  await expect.poll(() => asked).toContain("/institutes/7/analytics?period=all&classId=21");
});

test("a teacher of the institute gets no analytics of it", async ({ page, context, baseURL }) => {
  const asTeacher = { ...school, role: "teacher", canManage: false, isOwner: false, aiKey: null };
  const { asked, respond } = serve({ "/institutes": [asTeacher], "/institutes/7": asTeacher, "/assessments": [] });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=analytics");
  await expect(page.getByRole("tab", { name: "Assessments" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Analytics" })).toHaveCount(0);
  expect(asked.filter((path) => path.includes("/7/analytics"))).toEqual([]);
});

const site = {
  ...figures(58, null, 90), progress,
  institutes: [{ id: 7, name: "City School", assessments: 4, ...figures(64) }, { id: null, name: null, assessments: 9, ...figures(51) }],
  teachers: [{ id: 11, name: "Sara Khan", signInName: "sara@example.test", assessments: 4, ...figures(64) }],
};
for (const [path, user] of [["/admin/analytics", admin], ["/admin/analytics", superAdmin]]) {
  test(`${user.role} sees results by institute and teacher`, async ({ page, context, baseURL }) => {
    const { respond } = serve({
      "/admin/analytics": site,
      "/admin/overview": { users: { total: 1, students: 1, instructors: 0, admins: 0, verified: 1, unverified: 0 }, assessments: { total: 0, executed: 0 }, attempts: { total: 0, completed: 0, averageScore: 0 } },
    });
    await mockApi({ page, context, baseURL }, respond, user);
    await page.goto(path);
    await expect(page.getByRole("region", { name: "By institute" }).getByRole("row", { name: /Private assessments/ })).toContainText("51%");
    await expect(page.getByRole("region", { name: "By teacher" })).toContainText("sara@example.test");
    // No assessment here has a pass mark.
    await expect(page.getByText("Pass rate")).toHaveCount(0);
  });
}

test("the first month of results has figures but no line yet, and a filter can bring the line", async ({ page, context, baseURL }) => {
  const summary = { ...figures(61.67), progress: progress.slice(-1), needingHelp: [], weakest: [], classes: [], assessments: [] };
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.includes("/instructor-analytics/summary")) return url.includes("period=365d") ? { ...summary, progress } : summary;
    return [];
  }, instructor);
  await page.goto("/instructor/analytics");
  await expect(page.getByText("The progress line appears once there are results from two months.")).toBeVisible();
  await page.getByLabel("Period").selectOption({ label: "Last 12 months" });
  await expect(page.getByRole("group", { name: "Average by month" }).locator("svg")).toBeVisible();
});
