import { test, expect } from "@playwright/test";
import { instructor, mockApi, student } from "./mock-api.js";

const school = {
  id: 7, name: "City School", code: "CITY", role: "owner", canManage: true, isOwner: true, canCreateAssessments: true, endsAtClose: true,
  aiKey: { hasGeminiApiKey: true, problem: null, problemAt: null },
  settings: { teacherStudentAccess: "institute", teachersCanCreate: true, adminAssessmentAccess: "edit", allowsPrivateUse: false, endsAtClose: true },
};
const subject = (id, title, extra = {}) => ({
  id, title, teacherId: 11, teacherName: "Sara Khan", passPercent: 40, maxAttempts: 1, isReady: true, isExecuted: false, totalMarks: 10,
  opensAt: null, closesAt: null, endsAtClose: true, ...extra,
});
const midTerm = {
  id: 3, title: "Mid-Term", instituteId: 7, ownerId: null, isShared: true, releaseMode: "manual", releasedAt: null, isReleased: false, canManage: true,
};
const bilal = { id: 31, name: "Bilal", signInName: "CITY-1", classId: 21, className: "9-A" };

/** Notes every change as "METHOD /path" with its body. */
function serve(answer) {
  const sent = [];
  const respond = (rawUrl, request) => {
    const path = new URL(rawUrl).pathname.replace(/^\/api/, "");
    const method = request.method();
    if (method !== "GET") sent.push([`${method} ${path}`, request.postDataJSON()]);
    return answer(path, method, request);
  };
  return { sent, respond };
}

test("an owner builds an exam, chooses who takes what and releases the results", async ({ page, context, baseURL }) => {
  const exam = { ...midTerm, subjects: [] };
  let taken = [];
  const { sent, respond } = serve((path, method, request) => {
    if (path === "/institutes") return [school];
    if (path === "/institutes/7") return school;
    if (path === "/institutes/7/classes") return [{ id: 21, name: "9-A", schoolYear: "2026-27", studentCount: 1, teachers: [] }];
    if (path === "/institutes/7/staff") return { staff: [{ id: 11, name: "Sara Khan", role: "teacher" }], invitations: [] };
    if (path === "/exams") return method === "POST" ? exam : [];
    if (path === "/exams/3/subjects") {
      exam.subjects = [subject(5, "Biology", { isReady: false }), subject(6, "Maths")];
      return { id: 5 };
    }
    if (path === "/exams/3/students") return taken.length ? [{ ...bilal, subjectIds: taken, startedIds: [5] }] : [];
    if (path === "/exams/3/enrollments") {
      taken = [5, 6];
      return { enrolled: 1, unavailable: 0 };
    }
    if (path === "/exams/3/enrollments/remove") {
      taken = [5];
      return { removed: 1, kept: 0 };
    }
    if (path === "/exams/3/results") {
      return {
        average: 80, passed: 0, failed: 0, unfinished: 1, grading: 0,
        subjects: [{ id: 5, title: "Biology", average: 80 }, { id: 6, title: "Maths", average: null }],
        students: [
          {
            ...bilal, score: 8, totalMarks: 10, percentage: 80, rank: 1, rankedCount: 1, isFinal: false, isPassed: null,
            subjects: [{ id: 5, state: "done", score: 8, totalMarks: 10, percentage: 80, isPassed: true }],
          },
        ],
      };
    }
    if (path === "/exams/3") {
      if (method === "PUT") Object.assign(exam, { isReleased: request.postDataJSON().isReleased });
      return exam;
    }
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=exams");
  await page.getByRole("button", { name: "Create exam" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name of the exam").fill("Mid-Term");
  await dialog.getByRole("button", { name: "Create exam" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Mid-Term" })).toBeVisible();
  await page.getByRole("button", { name: "Add subject" }).click();
  await dialog.getByLabel("Subject", { exact: true }).fill("Biology");
  await dialog.getByLabel("Closing date").fill("2027-05-04");
  await dialog.getByRole("button", { name: "Add subject" }).click();
  await expect(dialog.getByText("Choose a teacher", { exact: true }).last()).toBeVisible();
  await dialog.getByLabel("Teacher who writes the questions").selectOption("11");
  await dialog.getByLabel("Closing time").fill("12:00");
  await dialog.getByRole("button", { name: "Add subject" }).click();
  await expect(page.getByRole("list", { name: "Subjects" })).toContainText("Not written yet");

  await page.getByRole("tab", { name: "Students" }).click();
  await page.getByLabel("Class", { exact: true }).selectOption("21");
  await page.getByRole("button", { name: "Add class" }).click();
  const maths = page.getByRole("checkbox", { name: "Bilal takes Maths" });
  await expect(maths).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Bilal takes Biology" })).toBeDisabled();
  await maths.click();
  await expect(maths).not.toBeChecked();

  await page.getByRole("tab", { name: "Results" }).click();
  await expect(page.getByRole("row", { name: /Bilal/ })).toContainText("Not taking it");
  await page.getByRole("button", { name: "Release results" }).click();
  await expect(dialog).toContainText("1 student has a subject that is still open");
  await dialog.getByRole("button", { name: "Release results" }).click();
  await expect(page.getByText("Results released", { exact: true })).toBeVisible();

  expect(sent).toEqual([
    ["POST /exams", { title: "Mid-Term", releaseMode: "manual", instituteId: 7 }],
    ["POST /exams/3/subjects", { title: "Biology", teacherId: 11, opensAt: null, closesAt: new Date("2027-05-04T12:00").toISOString(), passPercent: 40 }],
    ["POST /exams/3/enrollments", { classId: 21 }],
    ["POST /exams/3/enrollments/remove", { studentIds: [31], subjectIds: [6] }],
    ["PUT /exams/3", { isReleased: true }],
  ]);
});

test("a teacher writes the assigned subject, and cannot change what the institute decides", async ({ page, context, baseURL }) => {
  const assigned = {
    id: 5, title: "Biology", prompt: null, language: "en", max_attempts: 1, is_executed: false, external_links: [], question_blocks: [], revision: 1,
    institute_id: 7, institute_name: "City School", exam_id: 3, exam_title: "Mid-Term", is_assigned: true, is_ready: false, can_edit: true, can_manage: false,
    opens_at: "2027-05-04T07:00:00Z", closes_at: null, created_at: "2027-01-01T08:00:00Z", updated_at: "2027-01-01T08:00:00Z",
  };
  const { sent, respond } = serve((path) => {
    if (path === "/assessments") return [assigned];
    if (path === "/assessments/5") return assigned;
    if (path === "/institutes") return [{ ...school, role: "teacher", canManage: false, isOwner: false, aiKey: null }];
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/dashboard");
  const work = page.getByRole("list", { name: "Assigned to you" });
  await expect(work).toContainText("Mid-Term, City School");
  await expect(page.getByRole("link", { name: "Enroll in Biology" })).toHaveCount(0);
  await work.getByRole("link", { name: "Write the questions of Biology" }).click();

  await expect(page.getByLabel(/Assessment Title/)).toBeDisabled();
  await expect(page.getByLabel("Opening date")).toBeDisabled();
  await page.locator("#prompt").fill("Cells and tissues");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect.poll(() => sent.length).toBe(1);
  const [action, body] = sent[0];
  expect(action).toBe("PUT /assessments/5");
  expect(Object.keys(body).sort()).toEqual(["externalLinks", "language", "prompt", "questionBlocks", "revision"]);
});

test("a private teacher puts an existing assessment into an exam", async ({ page, context, baseURL }) => {
  const own = (id, title, extra) => ({ id, title, institute_id: null, instructor_id: 2, can_manage: true, exam_id: null, ...extra });
  const { sent, respond } = serve((path) => {
    if (path === "/exams/3") return { ...midTerm, instituteId: null, ownerId: 2, isShared: false, subjects: [] };
    if (path === "/assessments") return [own(8, "Algebra"), own(9, "Taken", { exam_id: 4 })];
    if (path === "/institutes") return [];
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/exams/3");
  await page.getByRole("button", { name: "Use an existing assessment" }).click();
  const choice = page.getByRole("dialog").getByRole("combobox");
  await expect(choice.getByRole("option")).toHaveText(["Choose an assessment", "Algebra"]);
  await choice.selectOption("8");
  await page.getByRole("button", { name: "Add to exam" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent).toEqual([["POST /exams/3/subjects", { assessmentId: 8, passPercent: 40 }]]);
});

test("a student sees no result before the release, and one total after it", async ({ page, context, baseURL }) => {
  let isReleased = false;
  const about = { id: 3, title: "Mid-Term", instituteId: 7, instituteName: "City School", instructorName: null };
  const { respond } = serve((path) => {
    if (path === "/student-analytics/assessments") {
      return [{
        id: 5, title: "Biology", examTitle: "Mid-Term", instituteId: 7, instituteName: "City School", maxAttempts: 1, attemptsUsed: 1, isLocked: true,
        status: "completed", completedAt: "2027-01-04T10:00:00Z", attemptId: 77, isReady: true, isResultHidden: !isReleased,
      }];
    }
    if (path === "/student-analytics/exams") {
      return [isReleased
        ? {
            ...about, isReleased, score: 8, totalMarks: 20, percentage: 40, isFinal: true, isPassed: false, rank: 2, rankedCount: 30, classAverage: 55.5,
            subjects: [
              { id: 5, title: "Biology", state: "done", score: 8, totalMarks: 10, isPassed: true, passPercent: 40 },
              { id: 6, title: "Maths", state: "absent", score: 0, totalMarks: 10, isPassed: false, passPercent: 40 },
            ],
          }
        : { ...about, isReleased, subjects: [{ id: 5, title: "Biology", state: "submitted" }] }];
    }
    if (path === "/student-analytics/recommendations") return [];
    if (path.endsWith("/start")) {
      return {
        attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds: 600,
        questions: [{ id: 1, questionOrder: 1, questionType: "true_false", questionText: "Water is wet.", options: null, durationPerQuestion: 300 }],
      };
    }
    if (path.endsWith("/submit")) return { attemptId: 77, status: "completed", isResultHidden: true };
  });
  await mockApi({ page, context, baseURL }, respond, student);
  await page.goto("/student/assessments/5/take");
  await page.getByRole("button", { name: /start assessment/i }).click();
  await page.getByRole("button", { name: /true/i }).click();
  await page.getByRole("button", { name: /submit exam/i }).first().click();
  await page.getByRole("button", { name: /submit now/i }).click();
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  await expect(page.getByText("You will see your result once it is released").first()).toBeVisible();
  await expect(page.getByText("Results not released yet")).toBeVisible();
  await expect(page.getByRole("link", { name: /View results/ })).toHaveCount(0);

  await page.goto("/student/analytics");
  await expect(page.getByRole("list", { name: "Subjects of Mid-Term" })).toContainText("Submitted");
  await expect(page.getByText("Your rank")).toHaveCount(0);

  isReleased = true;
  await page.reload();
  await expect(page.getByText("2 of 30")).toBeVisible();
  await expect(page.getByText("40% (8 / 20)")).toBeVisible();
  await expect(page.getByRole("list", { name: "Subjects of Mid-Term" })).toContainText("Absent, failed (pass mark 40%)");
});
