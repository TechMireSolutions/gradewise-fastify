import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { instructor, mockApi, student } from "./mock-api.js";

const admin = { id: 3, name: "Head Office", email: "admin@example.test", role: "admin", verified: true };
const key = { hasGeminiApiKey: true, problem: null, problemAt: null };
const settings = { teacherStudentAccess: "institute", teachersCanCreate: true, teachersCanChangeMarks: true, adminAssessmentAccess: "edit", allowsPrivateUse: false, endsAtClose: true };
const school = {
  id: 7, name: "City School", code: "CITY", role: "owner", canManage: true, isOwner: true, canCreateAssessments: true, endsAtClose: true, aiKey: key, settings,
};
const asTeacher = { ...school, role: "teacher", canManage: false, isOwner: false, aiKey: null };
const classes = [
  { id: 21, name: "9-A", schoolYear: "2026-27", studentCount: 2, teachers: [{ id: 2, name: "Teacher" }], isOwnClass: true },
  { id: 20, name: "8-A", schoolYear: "2025-26", studentCount: 1, teachers: [], isOwnClass: false },
];
const exam = {
  id: 5, title: "Physics midterm", prompt: "Forces", language: "en", max_attempts: 1, is_executed: true, external_links: [],
  question_blocks: [], instructor_name: "Sara Khan", institute_id: 7, institute_name: "City School", can_edit: true,
};

/** Answers for `institute`, then those of `extra`. Every change that is sent is kept in `sent`. */
function serve(institute, extra = () => undefined) {
  const sent = [];
  const respond = (rawUrl, request) => {
    const url = new URL(rawUrl);
    const path = url.pathname.replace(/^\/api/, "");
    if (request.method() !== "GET") sent.push({ method: request.method(), path, body: request.postDataJSON() });
    const own = extra(path, request, url);
    if (own !== undefined) return own;
    if (path === "/institutes") return institute ? [institute] : [];
    if (path === "/institutes/7") return institute;
    if (path === "/institutes/7/classes") return classes;
    if (path === "/assessments") return [];
    return undefined;
  };
  return { sent, respond };
}

test("a site admin creates an institute and names its owner", async ({ page, context, baseURL }) => {
  const all = [];
  const { sent, respond } = serve(null, (path, request) => {
    if (path === "/institutes/all") return all;
    if (path === "/institutes" && request.method() === "POST") {
      all.push({ id: 7, name: "City School", code: "CITY", createdAt: "2027-01-01T08:00:00Z", owners: [], teachers: 0, students: 0, assessments: 0 });
      return { id: 7, name: "City School", code: "CITY", isInvitationLater: false };
    }
  });
  await mockApi({ page, context, baseURL }, respond, admin);
  await page.goto("/admin/dashboard");
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Institutes" }).click();
  await expect(page.getByRole("heading", { name: "No institutes yet" })).toBeVisible();

  await page.getByRole("button", { name: "Create institute" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Institute name").fill("City School");
  await dialog.getByLabel("Short code").fill("city 1!");
  await dialog.getByRole("button", { name: "Create institute" }).click();
  await expect(dialog.getByLabel("Short code")).toHaveAttribute("aria-invalid", "true");
  expect(sent).toEqual([]);

  await dialog.getByLabel("Short code").fill("city");
  await dialog.getByLabel("Owner's full name").fill("Amina Raza");
  await dialog.getByLabel("Owner's email address").fill("amina@example.test");
  await dialog.getByRole("button", { name: "Create institute" }).click();
  await expect(page.getByText("The owner's invitation is on its way.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open City School" })).toBeVisible();
  // The server turns the code into capitals.
  expect(sent).toEqual([
    { method: "POST", path: "/institutes", body: { name: "City School", code: "city", ownerName: "Amina Raza", ownerEmail: "amina@example.test" } },
  ]);
});

test("an owner invites an admin, and hands over the exams of a teacher who leaves", async ({ page, context, baseURL }) => {
  const staff = [
    { id: 2, name: "Teacher", email: "teacher@example.test", role: "owner", joinedAt: "2026-09-01T08:00:00Z", assessmentCount: 0, canChange: false },
    { id: 11, name: "Sara Khan", email: "sara@example.test", role: "teacher", joinedAt: "2026-09-01T08:00:00Z", assessmentCount: 3, canChange: true },
  ];
  const { sent, respond } = serve(school, (path, request) => {
    if (path === "/institutes/7/staff") return { staff, invitations: [] };
    if (path === "/institutes/7/invitations" && request.method() === "POST") return { isLater: false };
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=staff");

  await page.getByRole("button", { name: "Invite someone" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Omar Ali");
  await dialog.getByLabel("Email address").fill("omar@example.test");
  await dialog.getByLabel("Role").selectOption("admin");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("The invitation is on its way.")).toBeVisible();

  await page.getByRole("button", { name: "Remove Sara Khan" }).click();
  await expect(dialog).toContainText("3");
  await dialog.getByRole("combobox").selectOption({ label: "Teacher (Owner)" });
  await dialog.getByRole("button", { name: /remove/i }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toEqual([
    { method: "POST", path: "/institutes/7/invitations", body: { name: "Omar Ali", email: "omar@example.test", role: "admin" } },
    { method: "POST", path: "/institutes/7/staff/11/remove", body: { successorId: 2 } },
  ]);
});

test("a class is copied to the next year, and opens its students", async ({ page, context, baseURL }) => {
  const people = [
    { id: 31, name: "Bilal", email: "bilal@example.test", rollNumber: "12", classes: [{ id: 21, name: "9-A", schoolYear: "2026-27" }] },
  ];
  const queries = [];
  const { sent, respond } = serve(school, (path, request, url) => {
    if (path.endsWith("/copy")) return { id: 22, copied: 3 };
    if (path === "/institutes/7/students") {
      queries.push(Object.fromEntries(url.searchParams));
      return { students: people, total: 1, page: 1, limit: 25 };
    }
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=classes");
  await page.getByRole("button", { name: "Copy to next year: 9-A, 2026-27" }).click();
  await expect(page.getByLabel("School year")).toHaveValue("2027-28");
  await page.getByRole("button", { name: "Make the new class" }).click();
  await expect(page.getByText("New class made with 3 people.")).toBeVisible();
  expect(sent.at(-1)).toEqual({ method: "POST", path: "/institutes/7/classes/21/copy", body: { name: "9-A", schoolYear: "2027-28" } });

  await page.getByRole("button", { name: "Students of 9-A, 2026-27" }).click();
  await expect(page).toHaveURL(/tab=students&class=21/);
  await expect(page.getByRole("list", { name: "Students of the institute" })).toContainText("Bilal");
  expect(queries.at(-1)).toMatchObject({ classId: "21" });
});

test("only an owner changes the AI key and what admins may do", async ({ page, context, baseURL }) => {
  const institute = { ...school, role: "admin", isOwner: false, aiKey: { ...key, hasGeminiApiKey: false } };
  const { sent, respond } = serve(institute, (path, request) => (request.method() === "PUT" ? { ...institute, name: "City School" } : undefined));
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=settings");
  await expect(page.getByRole("radio", { name: "Only see them and their results" })).toBeDisabled();
  await expect(page.getByText("Only the institute's owner can change the key.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save settings" })).toBeDisabled();
  await page.getByRole("radio", { name: "Only students of their own classes" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  expect(sent).toEqual([{ method: "PUT", path: "/institutes/7", body: { teacherStudentAccess: "classes" } }]);
});

test("saving a setting never undoes what a colleague changed meanwhile", async ({ page, context, baseURL }) => {
  let institute = school;
  const { sent, respond } = serve(school, (path, request) => {
    if (path !== "/institutes/7") return undefined;
    if (request.method() === "PUT") institute = { ...institute, settings: { ...institute.settings, ...request.postDataJSON() } };
    return institute;
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=settings");
  const own = page.getByRole("radio", { name: "Only students of their own classes" });
  await expect(own).not.toBeChecked();
  // The colleague's change arrives with the reload after the first save.
  institute = { ...school, settings: { ...settings, allowsPrivateUse: true } };
  await own.check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("radio", { name: "Yes, the students they see here" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Save settings" })).toBeDisabled();
  await page.getByRole("radio", { name: "No, only owners and admins create them" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect.poll(() => sent.map(({ body }) => body)).toEqual([{ teacherStudentAccess: "classes" }, { teachersCanCreate: false }]);
});

test("nothing becomes private by mistake when the institutes do not load", async ({ page, context, baseURL }) => {
  let isDown = true;
  const { sent, respond } = serve(asTeacher, (path, request) => {
    if (path === "/institutes" && isDown) return { refusal: "Server error", status: 500 };
    if (path === "/assessments" && request.method() === "POST") return exam;
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/assessments/create");
  const audience = page.getByLabel("Who is this assessment for?");
  await expect(page.getByText("Your institutes could not be loaded.")).toBeVisible();
  await expect(audience).toHaveValue("");
  await page.locator("#title").fill("Forces");
  await page.locator("#prompt").fill("Write questions about forces and motion.");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(audience).toBeFocused();
  await expect(page.locator("#audience-error")).toContainText("Choose “Private” or one of your institutes.");
  await page.getByRole("button", { name: "1 issue to fix" }).click();
  await page.locator("#form-errors").getByRole("button", { name: /^Who it is for/ }).click();
  await expect(audience).toBeFocused();
  expect(sent.filter(({ path }) => path === "/assessments")).toEqual([]);

  isDown = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await audience.selectOption({ label: "City School" });
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByRole("dialog", { name: "Assessment created" })).toBeVisible();
  expect(sent.find(({ path }) => path === "/assessments").body.instituteId).toBe(7);
});

test("a teacher sees neither staff nor settings, and creates an exam for the institute", async ({ page, context, baseURL }) => {
  const { sent, respond } = serve(asTeacher, (path, request) =>
    path === "/assessments" && request.method() === "POST" ? { ...exam, title: "Forces" } : undefined);
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=settings");
  await expect(page.getByRole("tab")).toHaveText(["Assessments", "Exams", "Classes", "Students", "Marking"]);

  await page.getByRole("main").getByRole("link", { name: /create/i }).first().click();
  await expect(page).toHaveURL(/create\?institute=7/);
  await expect(page.getByLabel("Who is this assessment for?")).toHaveValue("7");
  await page.locator("#title").fill("Forces");
  await page.locator("#prompt").fill("Write questions about forces and motion.");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByRole("dialog", { name: "Assessment created" })).toBeVisible();
  const created = sent.find(({ path, method }) => path === "/assessments" && method === "POST");
  expect(created.body.instituteId).toBe(7);
});

test("private work sends no institute, and people without one are not asked", async ({ page, context, baseURL }) => {
  const { sent, respond } = serve(null, (path, request) =>
    path === "/assessments" && request.method() === "POST" ? { ...exam, institute_id: null } : undefined);
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/assessments/create");
  await page.locator("#title").fill("Forces");
  await page.locator("#prompt").fill("Write questions about forces and motion.");
  await expect(page.getByLabel("Who is this assessment for?")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: /institute/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByRole("dialog", { name: "Assessment created" })).toBeVisible();
  expect(sent.find(({ path, method }) => path === "/assessments" && method === "POST").body).not.toHaveProperty("instituteId");
});

test("a whole class is enrolled at once in an institute's exam", async ({ page, context, baseURL }) => {
  const students = [31, 32].map((id) => ({ id, name: `Student ${id}`, email: `s${id}@example.test`, createdAt: "2026-12-01T10:00:00Z", source: "other", isEnrolled: false }));
  const { sent, respond } = serve(asTeacher, (path) => {
    if (path === "/assessments/5") return exam;
    if (path.endsWith("/candidates/ids")) return students;
    if (path.endsWith("/candidates")) return { students, total: 2, selectable: 2 };
    if (path.endsWith("/enrolled-students")) return [];
    if (path.endsWith("/enrollments")) return { enrolledIds: [31, 32], alreadyEnrolled: 0, unavailable: 0 };
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");
  await expect(page.getByText("Choose students of City School")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Register New Student" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enroll whole class" })).toHaveCount(0);
  await page.getByLabel("Class", { exact: true }).selectOption({ label: "9-A, 2026-27" });
  await page.getByRole("button", { name: "Enroll whole class" }).click();
  await expect(page.getByText("2 students enrolled.")).toBeVisible();
  expect(sent).toEqual([{ method: "POST", path: "/assessments/5/enrollments", body: { studentIds: [31, 32], classId: 21 } }]);
});

test("an admin with view only is offered the results but no changes", async ({ page, context, baseURL }) => {
  const viewOnly = { ...exam, can_edit: false };
  const { respond } = serve({ ...school, role: "admin", isOwner: false }, (path) => {
    if (path === "/assessments/5") return viewOnly;
    if (path === "/assessments") return [viewOnly];
    if (path.endsWith("/enrolled-students")) return [];
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/instructor/institutes/7");
  const row = page.getByRole("row", { name: /Physics midterm/ });
  await expect(row.getByRole("link", { name: /analytics/i })).toBeVisible();
  await expect(row.getByRole("button", { name: /delete/i })).toHaveCount(0);
  await expect(row.getByRole("link", { name: /edit|enroll/i })).toHaveCount(0);
  await page.goto("/instructor/assessments/5/edit");
  await expect(page.getByRole("button", { name: /save|update/i })).toHaveCount(0);
});

test("managers are warned when the AI key stops exams", async ({ page, context, baseURL }) => {
  const { respond } = serve({ ...school, aiKey: { ...key, hasGeminiApiKey: false } });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/dashboard");
  await expect(page.getByRole("main")).toContainText(/City School.*key/i);
});

test("an invitation asks for a password only when one is needed", async ({ page, baseURL }) => {
  const accepted = [];
  let invitation = { instituteName: "City School", name: "Omar Ali", email: "omar@example.test", role: "teacher", needsPassword: true };
  await page.route(/\/api\//, (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": baseURL, "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.url().endsWith("/invitations/view")) {
      return invitation
        ? route.fulfill({ status: 200, headers, json: { success: true, data: invitation } })
        : route.fulfill({ status: 410, headers, json: { success: false, message: "This invitation has expired or was withdrawn. Ask for a new one." } });
    }
    if (request.url().endsWith("/invitations/accept")) {
      accepted.push(request.postDataJSON());
      return route.fulfill({ status: 200, headers, json: { success: true, data: { email: "omar@example.test", instituteName: "City School" } } });
    }
    return route.fulfill({ status: 401, headers, json: { success: false, message: "Not signed in" } });
  });

  await page.goto("/institute-invitation/abc123");
  await expect(page.getByRole("heading", { name: "Join City School" })).toBeVisible();
  await page.getByRole("button", { name: "Join institute" }).click();
  expect(accepted).toEqual([]);
  await page.locator("#password").fill("Sunny-Day-42");
  await page.locator("#confirmPassword").fill("Sunny-Day-42");
  await page.getByRole("button", { name: "Join institute" }).click();
  await expect(page.getByRole("heading", { name: "You have joined" })).toBeVisible();
  expect(accepted).toEqual([{ token: "abc123", password: "Sunny-Day-42" }]);

  invitation = { ...invitation, needsPassword: false };
  await page.goto("/institute-invitation/def456");
  await expect(page.getByText("Keep signing in with the same password")).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);

  invitation = null;
  await page.goto("/institute-invitation/old");
  await expect(page.getByText("This invitation has expired or was withdrawn.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("students see whose exam it is, filter by it, and need no key for an institute's", async ({ page, context, baseURL }) => {
  const base = { maxAttempts: 1, attemptsUsed: 0, questionCount: 5, durationSeconds: 300, attemptId: null, completedAt: null, status: null };
  const list = [
    { ...base, id: 5, title: "Physics midterm", instructorName: "Sara Khan", instituteId: 7, instituteName: "City School" },
    { ...base, id: 6, title: "Algebra quiz", instructorName: "Ali Tutor", instituteId: null, instituteName: null },
  ];
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/byok-policy")) return { instructor: "optional", student: "required" };
    if (url.includes("/student-analytics/assessments")) return list;
  }, student);
  await page.goto("/student/dashboard");
  const main = page.getByRole("main");
  await expect(main.getByText("Algebra quiz")).toBeVisible();
  await page.getByLabel("Show exams of").selectOption({ label: "City School" });
  await expect(main.getByText("Algebra quiz")).toHaveCount(0);
  await expect(main.getByRole("heading", { name: "Physics midterm" })).toBeVisible();

  await page.goto("/student/assessments/6/take");
  await expect(page.getByText(/API key/i).first()).toBeVisible();
  await page.goto("/student/assessments/5/take");
  await expect(page.getByText("Physics midterm")).toBeVisible();
  await expect(page.getByText(/API key/i)).toHaveCount(0);
  const [started] = await Promise.all([
    page.waitForRequest((sent) => sent.method() === "POST" && /\/5\/|\/start/.test(sent.url())),
    page.getByRole("button", { name: /start/i }).click(),
  ]);
  expect(started.url()).toContain("5");
});

test("students without email are added with a password to hand out, and get a new one later", async ({ page, context, baseURL }) => {
  const PASSWORD = "Kf7m-Qp3x-9Tnd";
  const people = [];
  const { sent, respond } = serve(school, (path, request) => {
    if (path === "/institutes/7/students") return { students: people, total: people.length, page: 1, limit: 25 };
    if (path === "/students/import/check") return request.postDataJSON().students.map(({ rollNumber }) => (rollNumber === "7" ? "unavailable" : "new"));
    const credentials = (students) => students.map(({ name, signInName }) => ({ name, signInName, password: PASSWORD }));
    if (path === "/students/import") {
      const added = request.postDataJSON().students.map(({ name, email = null, rollNumber }) => ({
        id: 40 + Number(rollNumber), name, email, rollNumber, signInName: email ?? `CITY-${rollNumber}`, classes: [], signInStatus: "temporary_password", canReissue: true,
      }));
      people.push(...added);
      return { created: added.length, invited: 0, existing: [], unavailable: [], enrolled: 0, alreadyEnrolled: 0, invitationsLater: 0, credentials: credentials(added) };
    }
    if (path === "/students/reissue") return { updated: 1, invited: 0, skipped: 0, invitationsLater: 0, credentials: credentials(people.slice(0, 1)) };
  });
  await mockApi({ page, context, baseURL }, respond, instructor);
  await page.goto("/instructor/institutes/7?tab=students");

  await page.getByRole("button", { name: "Add student" }).click();
  await page.getByLabel("Full name").fill("Sana Ali");
  await page.getByRole("dialog").getByRole("button", { name: "Add student" }).click();
  await expect(page.getByText("Enter an email address, or a roll number below")).toBeVisible();
  await page.getByRole("dialog").getByLabel("Roll number").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Add student" }).click();
  const handOut = page.getByRole("dialog", { name: "Hand out the password" });
  await expect(handOut).toContainText("Sana Ali signs in as CITY-1.");
  const downloading = page.waitForEvent("download");
  await handOut.getByRole("button", { name: "Download list (CSV)" }).click();
  expect(await readFile(await (await downloading).path(), "utf8")).toContain(`Sana Ali,CITY-1,${PASSWORD}`);
  await handOut.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("list", { name: "Students of the institute" })).toContainText("CITY-1");

  await page.getByRole("button", { name: "Roll number of Sana Ali" }).click();
  await expect(page.getByText("signs in as CITY-1. A new number changes that")).toBeVisible();
  await page.getByRole("dialog").getByLabel("Roll number").fill("");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("This student has no email and signs in with the roll number")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "New password for Sana Ali" }).click();
  const reissue = page.getByRole("dialog", { name: "New way to sign in" });
  await expect(reissue.getByRole("radio")).toHaveCount(0);
  await reissue.getByRole("button", { name: "Make password" }).click();
  await expect(reissue.getByText("Temporary passwords for 1 student")).toBeVisible();
  expect(sent.at(-1).body).toEqual({ studentIds: [41], signInMethod: "temporary_password", instituteId: 7 });
  await reissue.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Leave anyway" }).click();

  await page.getByRole("button", { name: "Import list" }).click();
  await page.getByLabel("Or paste rows").fill("Name\tRoll number\nOmar Khan\t2\nZara Shah\t7");
  await page.getByRole("button", { name: "Use pasted rows" }).click();
  await expect(page.getByText("1 new, 0 already registered, 1 with a problem.")).toBeVisible();
  await expect(page.getByText("This roll number belongs to someone with another name.")).toBeVisible();
  await expect(page.getByText("1 student without email")).toBeVisible();
  await expect(page.getByText("How will they sign in the first time?")).toHaveCount(0);
  await page.getByRole("button", { name: "Import 1 student" }).click();
  await expect(page.getByRole("heading", { name: "1 student registered" })).toBeVisible();
  expect(sent.at(-1).body).toMatchObject({ instituteId: 7, students: [{ name: "Omar Khan", rollNumber: "2" }] });
});
