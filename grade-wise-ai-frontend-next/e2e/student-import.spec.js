import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { instructor, mockApi } from "./mock-api.js";

const physics = { id: 5, title: "Physics quiz", is_executed: false };
const PASSWORD = "Kf7m-Qp3x-9Tnd";

/** A small server that remembers the accounts: one student and one teacher exist already. */
function createServer() {
  const accounts = [
    { id: 1, name: "Old Student", email: "old@example.test", role: "student", signInStatus: "active", canReissue: false },
    { id: 2, name: "Teacher", email: "teacher@example.test", role: "instructor" },
  ];
  const server = { imports: [], reissues: [], failNext: false };
  const byEmail = (email) => accounts.find((account) => account.email === email);
  const statusOf = (method) => (method === "invite" ? "invited" : "temporary_password");

  server.respond = (rawUrl, request) => {
    const { pathname } = new URL(rawUrl);
    if (pathname.endsWith("/students/import/check")) {
      return request.postDataJSON().students.map(({ email }) => {
        const account = byEmail(email);
        return !account ? "new" : account.role === "student" ? "existing" : "unavailable";
      });
    }
    if (pathname.endsWith("/students/import")) {
      if (server.failNext) {
        server.failNext = false;
        return { refusal: "The server is busy.", status: 503 };
      }
      const body = request.postDataJSON();
      server.imports.push(body);
      const existing = body.students.filter(({ email }) => byEmail(email)).map(({ email }) => email);
      const created = body.students.filter(({ email }) => !byEmail(email));
      created.forEach((student) =>
        accounts.push({ id: accounts.length + 1, ...student, role: "student", signInStatus: statusOf(body.signInMethod), canReissue: true })
      );
      return {
        created: created.length,
        invited: body.signInMethod === "invite" ? created.length : 0,
        existing,
        unavailable: [],
        enrolled: body.assessmentId ? body.students.length : 0,
        alreadyEnrolled: 0,
        invitationsLater: 0,
        credentials: body.signInMethod === "invite" ? [] : created.map(({ name, email }) => ({ name, signInName: email, password: PASSWORD })),
      };
    }
    if (pathname.endsWith("/students/reissue")) {
      const body = request.postDataJSON();
      server.reissues.push(body);
      const students = accounts.filter(({ id }) => body.studentIds.includes(id));
      students.forEach((student) => (student.signInStatus = statusOf(body.signInMethod)));
      const credentials = students.map(({ name, email }) => ({ name, signInName: email, password: PASSWORD }));
      return { updated: students.length, invited: body.signInMethod === "invite" ? students.length : 0, skipped: 0, invitationsLater: 0, credentials: body.signInMethod === "invite" ? [] : credentials };
    }
    if (pathname.endsWith("/auth/students")) return { body: { students: accounts.filter(({ role }) => role === "student") } };
    if (pathname.endsWith("/enrolled-students")) return [];
    if (pathname.endsWith("/assessments")) return [physics];
  };
  return server;
}

const csvFile = (text, name = "class.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });

/** The smallest workbook Excel itself would open. */
function excelFile(rows) {
  const cells = rows.map((row) => `<row>${row.map((cell) => `<c t="inlineStr"><is><t>${cell}</t></is></c>`).join("")}</row>`);
  const files = {
    "[Content_Types].xml": `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Class" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${cells.join("")}</sheetData></worksheet>`,
  };
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])));
  return { name: "class.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(zipped) };
}

const fileInput = (page) => page.getByLabel("Student list file");
const row = (page, text) => page.getByRole("list", { name: "Students on the list" }).getByRole("listitem").filter({ hasText: text });

test("a CSV list is corrected, imported with temporary passwords, and they are not lost by accident", async ({ page, context, baseURL }) => {
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");
  await page.getByRole("tab", { name: "Import List" }).click();
  await fileInput(page).setInputFiles(
    csvFile("Name,Email\nAli Khan,ali@example.test\nSara Ali,sara@\nOld Student,old@example.test\nTeacher,teacher@example.test\nAli Again,ali@example.test")
  );

  await expect(page.getByText("1 new, 1 already registered, 3 with a problem.")).toBeVisible();
  await expect(row(page, "Teacher")).toContainText("Can't be used");
  await expect(row(page, "Ali Again")).toContainText("already on the list above");

  await page.getByLabel("Show only rows with a problem").check();
  await page.getByRole("button", { name: "Edit Sara Ali" }).click();
  await page.getByLabel("Email", { exact: true }).fill("sara@example.test");
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 new, 1 already registered, 2 with a problem.")).toBeVisible();

  await page.getByLabel("Give out temporary passwords").check();
  await page.getByRole("button", { name: "Import 3 students" }).click();
  await expect(page.getByRole("heading", { name: "2 students registered" })).toBeFocused();
  expect(server.imports).toEqual([
    {
      students: [
        { name: "Ali Khan", email: "ali@example.test" },
        { name: "Sara Ali", email: "sara@example.test" },
        { name: "Old Student", email: "old@example.test" },
      ],
      signInMethod: "temporary_password",
      assessmentId: 5,
    },
  ]);

  // Another tab keeps the passwords; leaving the page asks first.
  await page.getByRole("tab", { name: "Choose Students" }).click();
  await page.getByRole("tab", { name: "Import List" }).click();
  await page.getByRole("link", { name: "Back to Assessments" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Go back" }).click();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download list (CSV)" }).click();
  const csv = await readFile(await (await downloading).path(), "utf8");
  expect(csv).toContain(`Ali Khan,ali@example.test,${PASSWORD},${baseURL}/login`);
  await page.getByRole("button", { name: "Import another list" }).click();
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
});

test("an Excel list with Urdu names is imported by email link from the Students page", async ({ page, context, baseURL }) => {
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: "Import List" }).click();
  await fileInput(page).setInputFiles(excelFile([["Roll", "First Name", "Last Name", "Email"], ["1", "محمد", "علی", "m@example.test"], ["2", "Sara", "Ali", "s@example.test"]]));
  await expect(row(page, "محمد علی")).toContainText("New");

  await page.getByLabel("Also enroll them in an assessment").selectOption("5");
  await page.getByRole("button", { name: "Import 2 students" }).click();
  await expect(page.getByText("Emails to 2 students are being sent")).toBeVisible();
  expect(server.imports[0]).toMatchObject({ signInMethod: "invite", assessmentId: 5, students: [{ name: "محمد علی" }, { name: "Sara Ali" }] });
  await expect(page.getByText("Invited", { exact: true })).toHaveCount(2);
});

test("pasted rows without known headings ask for the columns, and a failed import keeps the list", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.failNext = true;
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: "Import List" }).click();

  await page.getByLabel("Or paste rows").fill("Ali Khan\nSara Ali");
  await page.getByRole("button", { name: "Use pasted rows" }).click();
  await expect(page.getByText("Choose which columns hold")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Import 0/ })).toBeDisabled();
  await page.getByRole("button", { name: "Choose another list" }).click();

  await page.getByLabel("Or paste rows").fill("Ali Khan\tali@example.test");
  await page.getByRole("button", { name: "Use pasted rows" }).click();
  await page.getByRole("button", { name: "Import 1 student" }).click();
  await expect(page.getByText("The server is busy.")).toBeVisible();
  await page.getByRole("button", { name: "Import 1 student" }).click();
  await expect(page.getByRole("heading", { name: "1 student registered" })).toBeVisible();
});

test("files that cannot be used say why", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, createServer().respond, instructor);
  await page.goto("/instructor/assessments/5/enroll");
  await page.getByRole("tab", { name: "Import List" }).click();
  const refuse = async (file, message) => {
    await fileInput(page).setInputFiles(file);
    await expect(page.getByText(message)).toBeVisible();
  };
  await refuse({ ...csvFile(""), buffer: Buffer.from([0xe3, 0xcd, 0x2c, 0xe3]) }, "Upload the Excel file itself");
  await refuse(csvFile("not a workbook", "class.xlsx"), "This Excel file cannot be read");
  await refuse(csvFile("Name,Email\n"), "No students were found");
  await refuse(csvFile(`Name,Email\n${"Ali,a@example.test\n".repeat(501)}`), "This list has 501 students");
});

test("a student who has not signed in gets a new temporary password", async ({ page, context, baseURL }) => {
  const server = createServer();
  await mockApi({ page, context, baseURL }, server.respond, instructor);
  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: "Import List" }).click();
  await page.getByLabel("Or paste rows").fill("Ali Khan\tali@example.test");
  await page.getByRole("button", { name: "Use pasted rows" }).click();
  await page.getByRole("button", { name: "Import 1 student" }).click();

  await page.getByLabel("Show only students who have not signed in yet (1)").check();
  await expect(page.getByText("Old Student")).toHaveCount(0);
  await page.getByRole("button", { name: "New link or password for Ali Khan" }).click();
  const dialog = page.getByRole("dialog", { name: "New way to sign in" });
  await dialog.getByLabel("Give out temporary passwords").check();
  await dialog.getByRole("button", { name: "Make password" }).click();
  await expect.poll(() => server.reissues).toEqual([{ studentIds: [3], signInMethod: "temporary_password" }]);

  // Closing asks first, because the password was not downloaded.
  await dialog.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Go back" }).click();
  const downloading = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download slips to print (PDF)" }).click();
  expect((await downloading).suggestedFilename()).toBe("temporary_passwords.pdf");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Temporary password", { exact: true })).toBeVisible();
});

test("signing in with a temporary password leads to choosing a new one", async ({ page, baseURL }) => {
  let changed = null;
  let signedIn = null;
  await page.route(/\/api\//, (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": baseURL,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.url().endsWith("/auth/login")) {
      signedIn = request.postDataJSON();
      return route.fulfill({ status: 200, headers, json: { success: true, passwordSetupRequired: true, resetId: "one-time-token" } });
    }
    if (request.url().endsWith("/auth/change-password")) {
      changed = request.postDataJSON();
      return route.fulfill({ status: 200, headers, json: { success: true } });
    }
    return route.fulfill({ status: 401, headers, json: { success: false, message: "Unauthorized" } });
  });
  await page.goto("/login");
  await page.getByLabel("Email or sign-in name").fill("1042");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("a sign-in name such as CITY-1042")).toBeVisible();
  await page.getByLabel("Email or sign-in name").fill("city-1042");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();

  await expect(page).toHaveURL(/\/reset-password\/one-time-token$/);
  expect(signedIn).toMatchObject({ signInName: "city-1042", password: PASSWORD });
  await page.locator("#newPassword").fill("MyOwnPassword1!");
  await page.locator("#confirmPassword").fill("MyOwnPassword1!");
  await page.getByRole("button", { name: "Set New Password" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(changed).toEqual({ newPassword: "MyOwnPassword1!", resetId: "one-time-token" });
});
