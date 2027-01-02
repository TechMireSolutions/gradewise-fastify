import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { QUESTION_TYPE_SETTINGS } from "../src/config/questionTypes/index.js";
import { mockApi } from "./mock-api.js";

const admin = { id: 3, name: "Head of School", email: "admin@example.test", role: "admin", verified: true, provider: "manual" };
const superAdmin = { ...admin, id: 4, name: "Owner", email: "owner@example.test", role: "super_admin" };

/** A small server: it keeps the accounts, and says who may be changed as the real one does. */
function serveAccounts(requester) {
  const person = (id, name, role, more) => ({ id, name, role, email: `${id}@example.test`, verified: true, stoppedAt: null, onlyOwnerOf: [], createdAt: "2026-05-01T09:00:00Z", ...more });
  const people = [
    { ...person(4, "Owner", "super_admin"), email: superAdmin.email },
    { ...person(3, "Head of School", "admin"), email: admin.email },
    person(5, "Second Admin", "admin"),
    person(6, "Sara Teacher", "instructor", { onlyOwnerOf: ["City School"] }),
    person(7, "Ali Student", "student"),
  ];
  const canManage = ({ id, role }) =>
    id !== requester.id && role !== "super_admin" && (role !== "admin" || requester.role === "super_admin");
  const changes = [];
  const respond = (url, request) => {
    const { pathname, searchParams } = new URL(url);
    const path = pathname.replace(/^.*\/api/, "");
    if (request.method() !== "GET") changes.push([path, request.postDataJSON()]);
    const change = path.match(/^\/admin\/users\/(\d+)\/(stop|start|erase)$/);
    if (change) {
      const target = people.find(({ id }) => id === Number(change[1]));
      if (change[2] === "erase") people.splice(people.indexOf(target), 1);
      else target.stoppedAt = change[2] === "stop" ? "2026-06-01T09:00:00Z" : null;
      return {};
    }
    if (path === "/admin/hand-over" && request.postDataJSON().password !== "right") {
      return { refusal: "The password is wrong.", status: 403 };
    }
    if (path === "/admin/users") {
      const [role, status] = [searchParams.get("role"), searchParams.get("status")];
      const users = people
        .filter((one) => (!role || one.role === role) && (!status || Boolean(one.stoppedAt) === (status === "stopped")))
        .map((one) => ({ ...one, signInName: one.email, canManage: canManage(one) }));
      return { body: { users, total: users.length, page: 1, limit: 50 } };
    }
    if (path === "/admin/overview") {
      return { users: { total: people.length, admins: 2, instructors: 1, students: 1, superAdmins: 1, verified: 5, unverified: 0, stopped: people.filter((one) => one.stoppedAt).length }, assessments: { total: 0, executed: 0 }, attempts: { total: 0, completed: 0, averageScore: 0 } };
    }
    if (path === "/admin/activity") {
      return {
        entries: [{ id: 1, action: "role_changed", actorName: "Owner", targetName: "Sara Teacher", details: { from: "student", to: "instructor" }, createdAt: "2026-06-01T09:00:00Z" }],
        total: 1, page: 1, limit: 50,
      };
    }
    if (path === "/admin/analytics") return { completed: 0, progress: [], institutes: [], teachers: [] };
    if (path === "/institutes" || path.startsWith("/institutes?")) return [];
    if (path.endsWith("/byok-policy")) return { instructor: "optional", student: "optional" };
    return undefined;
  };
  return { respond, changes };
}

const rowOf = (page, name) => page.getByRole("row", { name: new RegExp(name) });

test("admins and the super admin have the same menu", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const menus = [];
  for (const user of [admin, superAdmin]) {
    await mockApi({ page, context, baseURL }, serveAccounts(user).respond, user);
    await page.goto("/admin/dashboard");
    await expect(page.getByText("Owner changed the role of Sara Teacher from Student to Instructor")).toBeVisible();
    const menu = page.getByRole("navigation", { name: "Primary" }).getByRole("link");
    await expect(menu.filter({ hasText: "System" })).toBeVisible();
    menus.push(await menu.allInnerTexts());
  }
  expect(menus[0]).toEqual(["Dashboard", "Users", "Institutes", "Analytics", "AI Keys", "System", "Profile"]);
  expect(menus[1]).toEqual(menus[0]);
});

test("old super admin links open the shared pages", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, serveAccounts(superAdmin).respond, superAdmin);
  await page.goto("/super-admin/users?role=admin");
  await expect(page).toHaveURL(/\/admin\/users\?role=admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Users" })).toBeVisible();
});

test("an admin cannot change admins, and only the super admin makes them", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi({ page, context, baseURL }, serveAccounts(admin).respond, admin);
  await page.goto("/admin/users");
  for (const name of ["Owner", "Second Admin"]) {
    await expect(rowOf(page, name)).toContainText("Protected");
    await expect(rowOf(page, name).getByRole("button")).toHaveCount(0);
  }
  await expect(rowOf(page, "Head of School")).toContainText("Your account");
  await expect(rowOf(page, "Ali Student").getByRole("button")).toHaveText(["Change role", "Stop"]);

  await page.getByRole("button", { name: "Add user" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Instructor", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Admin", { exact: true })).toHaveCount(0);
});

test("an admin stops an account and starts it again", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { respond, changes } = serveAccounts(admin);
  await mockApi({ page, context, baseURL }, respond, admin);
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "Stop: Sara Teacher" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nobody else owns City School");
  await page.getByRole("button", { name: "Stop account" }).click();
  await expect(rowOf(page, "Sara Teacher")).toContainText("Stopped");
  await expect(page.getByRole("button", { name: /^Erase/ })).toHaveCount(0);

  await page.getByLabel("Filter by status").selectOption("stopped");
  await expect(rowOf(page, "Ali Student")).toHaveCount(0);
  await page.getByLabel("Filter by status").selectOption("");
  await page.getByRole("button", { name: "Start: Sara Teacher" }).click();
  await expect(rowOf(page, "Sara Teacher")).toContainText("Active");
  expect(changes.map(([path]) => path)).toEqual(["/admin/users/6/stop", "/admin/users/6/start"]);
});

test("the super admin changes admins and erases a stopped account", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { respond, changes } = serveAccounts(superAdmin);
  await mockApi({ page, context, baseURL }, respond, superAdmin);
  await page.goto("/admin/users");
  await expect(rowOf(page, "Second Admin").getByRole("button")).toHaveText(["Change role", "Stop"]);
  await page.getByRole("button", { name: "Stop: Ali Student" }).click();
  await page.getByRole("button", { name: "Stop account" }).click();
  await page.getByRole("button", { name: "Erase: Ali Student" }).click();
  await expect(page.getByRole("dialog")).toContainText("This cannot be undone");
  await page.getByRole("button", { name: "Erase for ever" }).click();
  await expect(rowOf(page, "Ali Student")).toHaveCount(0);
  await expect.poll(() => changes.map(([path]) => path)).toEqual(["/admin/users/7/stop", "/admin/users/7/erase"]);
});

test("the super admin hands the role over with their password", async ({ page, context, baseURL }) => {
  const { respond, changes } = serveAccounts(superAdmin);
  await mockApi({ page, context, baseURL }, respond, superAdmin);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Hand over the role" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("New super admin").selectOption({ label: "Second Admin (5@example.test)" });
  await dialog.getByLabel("Your password").fill("wrong");
  await dialog.getByRole("button", { name: "Hand over", exact: true }).click();
  await expect(dialog.getByText("The password is wrong.")).toBeVisible();
  await dialog.getByLabel("Your password").fill("right");
  await dialog.getByRole("button", { name: "Hand over", exact: true }).click();
  await expect(page.getByText("You are now an admin.")).toBeVisible();
  expect(changes.at(-1)).toEqual(["/admin/hand-over", { userId: 5, password: "right" }]);
});

test("an admin has no hand over on their profile", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, serveAccounts(admin).respond, admin);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Gemini API key" }).first()).toBeVisible();
  await expect(page.getByText("Super admin role")).toHaveCount(0);
});

test("someone whose account was stopped is signed out and told why", async ({ page, context, baseURL }) => {
  const stopped = { refusal: "ACCOUNT_STOPPED", status: 401 };
  await mockApi({ page, context, baseURL }, () => stopped, { ...admin, role: "student" });
  await page.route(/\/auth\/me$/, (route) =>
    route.fulfill({
      status: 401,
      headers: { "access-control-allow-origin": baseURL, "access-control-allow-credentials": "true" },
      json: { success: false, message: "ACCOUNT_STOPPED" },
    })
  );
  await page.goto("/student/dashboard");
  await expect(page.getByText("This account has been stopped")).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/login/);
});

test("the System page says why no email is sent", async ({ page, context, baseURL }) => {
  const checks = { database: true, redis: true, encryption: "enabled", asyncJobs: "enabled", email: "refused" };
  const { respond } = serveAccounts(admin);
  await mockApi({ page, context, baseURL }, (url, request) =>
    url.endsWith("/health") ? { body: { status: "ok", timestamp: "2026-06-01T09:00:00Z", version: "2.1.0", checks } } : respond(url, request), admin);
  await page.goto("/admin/system");
  await expect(page.getByRole("heading", { name: "A service has a problem" })).toBeVisible();
  await expect(page.getByText("Login refused")).toBeVisible();
  await expect(page.getByText(/creates a new Google App Password/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Email account" })).toHaveCount(0);

  checks.email = "working";
  await page.getByRole("button", { name: "Check now" }).click();
  await expect(page.getByRole("heading", { name: "All services are working" })).toBeVisible();
});

const EXAM_DEFAULTS = {
  ...QUESTION_TYPE_SETTINGS, wrongAnswerMarks: 0, attempts: 1, passPercent: 40, weakPercent: 60, graceSeconds: 120,
};
const numbers = (values, decimals = 0) => ({
  values,
  bounds: Object.fromEntries(Object.keys(values).map((name) => [name, { min: 0, max: 10_800, decimals }])),
  isSaved: false,
});
const siteSettings = () => ({
  limits: {
    values: { invitationsPerDay: 400, newStudentsPerDay: 1000, sessionHours: 24, idleMinutes: 60, rememberDays: 30, temporaryPasswordDays: 30, invitationDays: 7, resetLinkHours: 1, draftDays: 30 },
    bounds: {
      invitationsPerDay: { min: 1, max: 2000 }, newStudentsPerDay: { min: 1, max: 10_8000 }, sessionHours: { min: 1, max: 168 }, rememberDays: { min: 1, max: 90 },
      temporaryPasswordDays: { min: 1, max: 90 }, invitationDays: { min: 1, max: 30 }, resetLinkHours: { min: 1, max: 24 }, idleMinutes: { min: 5, max: 480 }, draftDays: { min: 7, max: 180 },
    },
    isSaved: false,
  },
  protection: numbers({ triesPerAccount: 10, signInsPerAddress: 100, quickSignInsPerAddress: 20, signUpsPerAddress: 10, captchaPercent: 40 }),
  exams: numbers(EXAM_DEFAULTS, 2),
  contact: { values: {}, isSaved: false },
  recaptcha: { siteKey: null, isSaved: false, isOnServer: true },
  google: { projectId: "grade-wise-ai-v2", isSaved: false, isOnServer: true },
});

/** Stands in for Google's script: a token names the key it was made with. */
const fakeRecaptcha = `
  window.grecaptcha = {
    ready: (run) => run(),
    render: (_element, { sitekey }) => sitekey,
    execute: async (key, { action }) => key + "/" + action,
  };`;

test("the super admin sets up, tests and removes the email account", async ({ page, context, baseURL }) => {
  let account = { address: null, source: null };
  const sent = [];
  const { respond } = serveAccounts(superAdmin);
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/config/settings")) return siteSettings();
    if (url.endsWith("/config/email/test")) return { body: { message: "Test email sent to owner@example.test." } };
    if (!url.endsWith("/config/email")) return respond(url, request);
    if (request.method() === "PUT") {
      sent.push(request.postDataJSON());
      if (sent.length === 1) return { refusal: "Gmail did not accept this address and App Password, so nothing was saved.", status: 422 };
      account = { address: "school@gmail.com", source: "saved" };
    }
    if (request.method() === "DELETE") {
      account = { address: null, source: null };
    }
    return account;
  }, superAdmin);
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Set up email" }).click();

  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Check and save" });
  await dialog.getByLabel("Gmail address").fill("school@gmail.com");
  await dialog.getByLabel("App Password", { exact: true }).fill("MyPassword1!");
  await save.click();
  await expect(dialog.getByText("An App Password has 16 letters.")).toBeVisible();
  expect(sent).toHaveLength(0);

  await dialog.getByLabel("App Password", { exact: true }).fill("abcd efgh ijkl mnop");
  await save.click();
  await expect(dialog.getByText("Gmail did not accept this address")).toBeVisible();
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("school@gmail.com")).toBeVisible();

  await page.getByRole("button", { name: "Send me a test email" }).click();
  await expect(page.getByText("Test email sent to owner@example.test.")).toBeVisible();

  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("button", { name: "Set up email" })).toBeVisible();
});

test("the super admin changes the settings, and wrong keys are not saved", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const settings = siteSettings();
  const sent = [];
  const { respond } = serveAccounts(superAdmin);
  await page.route(/google\.com\/recaptcha\/api\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: fakeRecaptcha }));
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/public-settings")) return { contact: settings.contact.values, exams: settings.exams.values };
    const [, group] = url.match(/\/config\/settings(?:\/(\w+))?$/) ?? [];
    if (!url.includes("/config/settings")) return respond(url, request);
    if (request.method() === "DELETE") settings.contact = { values: {}, isSaved: false };
    if (request.method() === "PUT") {
      const body = request.postDataJSON();
      sent.push([group, body]);
      if (body.secretKey?.startsWith("wrong")) return { refusal: "Google did not accept these keys, so nothing was saved.", status: 422 };
      if (group === "recaptcha") settings.recaptcha = { siteKey: body.siteKey, isSaved: true, isOnServer: true };
      else settings[group] = { ...settings[group], values: body, isSaved: true };
    }
    return settings;
  }, superAdmin);
  await page.goto("/admin/system");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const group = (name) => page.getByRole("region", { name });
  const dialog = page.getByRole("dialog");

  await group("Limits and times").getByRole("button", { name: "Change" }).click();
  await dialog.getByLabel("Sign-in lasts (hours)").fill("200");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a whole number from 1 to 168")).toBeVisible();
  expect(sent).toHaveLength(0);
  await dialog.getByLabel("Sign-in lasts (hours)").fill("8");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(group("Limits and times").getByText("8 hours")).toBeVisible();
  expect(sent[0][1]).toMatchObject({ sessionHours: 8, invitationsPerDay: 400 });

  await group("Name and contact").getByRole("button", { name: "Change" }).click();
  await dialog.getByLabel("Site name").fill("City <School>");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Use letters, numbers and spaces")).toBeVisible();
  await dialog.getByLabel("Site name").fill("City School");
  await dialog.getByLabel("Support email").fill("help@school.test");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("contentinfo").getByText("help@school.test")).toBeVisible();
  await expect(page.getByRole("link", { name: "City School" }).first()).toBeVisible();
  await group("Name and contact").getByRole("button", { name: "Use the default" }).click();
  await dialog.getByRole("button", { name: "Use the default" }).click();
  await expect(page.getByRole("contentinfo").getByText("support@gradewiseai.com")).toBeVisible();

  await group("Sign-in protection").getByRole("button", { name: "Change" }).click();
  await dialog.getByLabel("New accounts per address").fill("60");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(group("Sign-in protection").getByText("60", { exact: true })).toBeVisible();

  await group("Exams").getByRole("button", { name: "Change" }).click();
  await dialog.getByLabel("Marks lost for a wrong answer").fill("1.5");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText(/Not more than the marks/)).toBeVisible();
  await dialog.getByLabel("Marks lost for a wrong answer").fill("0.25");
  await dialog.getByLabel("Multiple choice, time (seconds)").fill("75");
  await dialog.getByLabel("Attempts").fill("3");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(group("Exams").getByText("75 seconds")).toBeVisible();

  // A new assessment starts from them without loading the page again.
  await page.evaluate(() => window.next.router.push("/instructor/assessments/create"));
  await expect(page.getByLabel("Number of attempts")).toHaveValue("3");
  await expect(page.locator("#duration-0")).toHaveValue("1");
  await expect(page.locator("#duration-seconds-0")).toHaveValue("15");
  await openMore(page);
  await expect(page.locator("#negativeMarks-0")).toHaveValue("-0.25");
  await page.goBack();

  const siteKey = "new-site-key-0123456789";
  await group("reCAPTCHA").getByRole("button", { name: "Change" }).click();
  await dialog.getByLabel("Site key").fill(siteKey);
  await dialog.getByLabel("Secret key", { exact: true }).fill("wrong-secret-0123456789");
  await dialog.getByRole("button", { name: "Check and save" }).click();
  await expect(dialog.getByText("Google did not accept these keys")).toBeVisible();
  await dialog.getByLabel("Secret key", { exact: true }).fill("right-secret-0123456789");
  await dialog.getByRole("button", { name: "Check and save" }).click();
  await expect(group("reCAPTCHA").getByText(siteKey)).toBeVisible();
  expect(sent.at(-1)[1].token).toBe(`${siteKey}/settings_check`);

  await group("Google sign-in").getByRole("button", { name: "Change" }).click();
  await expect(dialog.getByText(/signed out once/)).toBeVisible();
  await dialog.getByLabel("Project ID").fill("Not A Project");
  await dialog.getByRole("button", { name: "Check with Google and save" }).click();
  await expect(dialog.getByText(/Copy the project ID/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("an admin can neither see nor open the settings", async ({ page, context, baseURL }) => {
  const asked = [];
  const { respond } = serveAccounts(admin);
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.includes("/config/settings")) asked.push(url);
    if (url.endsWith("/health")) return { body: { status: "ok", timestamp: "2026-06-01T09:00:00Z", version: "2.1.0", checks: { database: true, redis: true, encryption: "enabled", asyncJobs: "enabled", email: "working" } } };
    return respond(url, request);
  }, admin);
  await page.goto("/admin/system");
  await expect(page.getByRole("heading", { level: 1, name: "System Health" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toHaveCount(0);
  expect(asked).toEqual([]);
});

for (const isDown of [false, true]) {
  test(`sign-in works ${isDown ? "when the settings do not load" : "with the saved reCAPTCHA key"}`, async ({ page }) => {
    const tokens = [];
    await page.route(/google\.com\/recaptcha\/api\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: fakeRecaptcha }));
    await page.route(/\/api\//, (route) => {
      const url = route.request().url();
      if (url.endsWith("/public-settings")) {
        return isDown ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { success: true, data: { recaptchaSiteKey: "saved-key" } } });
      }
      if (url.endsWith("/auth/login")) tokens.push(route.request().postDataJSON().captchaToken);
      return route.fulfill({ status: 401, json: { success: false, message: "INVALID_CREDENTIALS" } });
    });
    await page.goto("/login");
    await page.locator("input[name=signInName]").fill("owner@example.test");
    await page.locator("input[name=password]").fill("Password1!");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await expect(page.getByText("The sign-in details are incorrect.").first()).toBeVisible();
    if (isDown) expect(tokens[0]).not.toContain("saved-key");
    else expect(tokens).toEqual(["saved-key/login"]);
  });
}
