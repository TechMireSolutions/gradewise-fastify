import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const block = { id: 1, question_type: "true_false", question_count: 2, duration_per_question: 60, positive_marks: 1, negative_marks: 0 };
const physics = {
  id: 5, title: "Physics midterm", prompt: "Cover chapters one to three.", language: "en", max_attempts: 1,
  is_executed: true, external_links: [], question_blocks: [block],
};
const biology = { ...physics, id: 6, title: "Biology quiz" };
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const paperQuestions = [
  { question_text: "Unit of force?", question_type: "multiple_choice", options: ["Newton", "Joule", "Watt"], correct_answer: "Newton", positive_marks: 2 },
  { question_text: "Is light a wave?", question_type: "true_false", options: ["True", "False"], correct_answer: "True", positive_marks: 1 },
];

/** Opens the paper dialog on its settings, and records what it asks the server for. */
async function openPaper({ page, context, baseURL }, respond = () => undefined) {
  const prints = [];
  const loads = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/print")) prints.push(request.postDataJSON());
    if (url.includes("/preview-questions")) loads.push(url);
    const answer = respond(url, request);
    if (answer) return answer;
    if (url.includes("/preview-questions")) return { body: { questions: paperQuestions } };
    if (url.endsWith("/assessments/5")) return physics;
  }, instructor);
  await page.goto("/instructor/assessments/5");
  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: /english/i }).nth(0).click();
  return { prints, loads };
}

async function fillSchool(page) {
  await page.locator("#instituteName").fill("City College");
  await page.locator("#teacherName").fill("Teacher");
}

test("missing paper details are shown at their fields", async ({ page, context, baseURL }) => {
  const { loads } = await openPaper({ page, context, baseURL });
  await expect(page.locator("#paperDuration")).toHaveValue("2 Mins");
  await page.locator("#totalMarks").fill("0");
  await page.getByRole("button", { name: "Preview Paper" }).click();

  await expect(page.getByText("Please enter the institute name.")).toBeVisible();
  await expect(page.getByText("Enter total marks above zero.")).toBeVisible();
  await expect(page.locator("#instituteName")).toBeFocused();
  await page.getByRole("button", { name: /Use automatic value/ }).click();
  await expect(page.locator("#totalMarks")).toHaveValue("2");
  expect(loads).toHaveLength(0);
});

test("the focused control keeps an outline in high contrast mode, and only that one", async ({ page, context, baseURL }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openPaper({ page, context, baseURL });
  const outlined = () => page.locator("input, textarea, select, button, a, main").evaluateAll((elements) =>
    elements.filter((element) => getComputedStyle(element).outlineStyle !== "none").map((element) => element.id || element.textContent.trim()));

  await page.locator("#paperDuration").focus();
  await expect.poll(outlined).toEqual(["paperDuration"]);
  // Moving there with the keyboard, because buttons show focus for the keyboard only.
  const preview = page.getByRole("button", { name: "Preview Paper" });
  for (let i = 0; i < 40 && !(await preview.evaluate((button) => button === document.activeElement)); i += 1) {
    await page.keyboard.press("Tab");
  }
  await expect.poll(outlined).toEqual(["Preview Paper"]);
});

test("a paper is previewed and downloaded with its layout, and its key apart", async ({ page, context, baseURL }) => {
  const { prints, loads } = await openPaper({ page, context, baseURL });
  await fillSchool(page);
  await expect(page.locator("#sectionStart option")).toHaveCount(2);
  await page.locator("#columns").selectOption("2");
  await page.locator("#sectionStart").selectOption("column");
  await page.locator("#versionCount").selectOption("2");
  await page.getByLabel("Add a Bubble Answer Sheet").check();
  await page.locator("#className").fill("9-B");
  await page.locator("#watermark").selectOption("sample");
  await page.getByLabel("Add a Marks Table").check();
  await page.getByRole("button", { name: "Preview Paper" }).click();

  const download = async (name) => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
    return file.suggestedFilename();
  };
  expect(await download("Download Paper")).toBe("Physics_midterm_Paper_A_EN.pdf");
  await page.getByRole("tab", { name: "Version B" }).click();
  expect(await download("Download Paper")).toBe("Physics_midterm_Paper_B_EN.pdf");
  await page.getByRole("tab", { name: "Answer Key" }).click();
  expect(await download("Download Answer Key")).toBe("Physics_midterm_Answer_Key_EN.pdf");

  await page.getByRole("tab", { name: "Version B" }).click();
  expect(await download("Download Word")).toBe("Physics_midterm_Paper_B_EN.docx");
  expect(prints.at(-1)).toMatchObject({ format: "docx", version: 1 });
  const made = prints.length;
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Everything" }).click()]);
  expect(zip.suggestedFilename()).toBe("Physics_midterm_EN.zip");
  expect(Object.keys(unzipSync(new Uint8Array(readFileSync(await zip.path()))))).toEqual([
    "Physics_midterm_Paper_A_EN.pdf", "Physics_midterm_Paper_B_EN.pdf", "Physics_midterm_Answer_Key_EN.pdf",
  ]);
  // The three PDFs were already on screen.
  expect(prints).toHaveLength(made);

  const last = prints.findLast((print) => print.format === "pdf");
  expect(last).toMatchObject({ document: "answer_key", columns: 2, sectionStart: "column", versionCount: 2, includeAnswerSheet: true, totalMarks: 3, className: "9-B", watermark: "Sample", showMarksTable: true });
  expect(last.questions.map((question) => question.correctAnswer)).toEqual(["Newton", "True"]);
  expect(prints.some((print) => print.version === 1)).toBe(true);

  await page.getByRole("button", { name: "Back to Settings" }).click();
  await page.locator("#pageSize").selectOption("A5");
  await expect(page.locator("#columns")).toBeDisabled();
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1)).toMatchObject({ pageSize: "A5", columns: 1, sectionStart: "continue" });
  expect(new Set(loads).size).toBe(1);
});

test("students may be asked to attempt only some questions", async ({ page, context, baseURL }) => {
  const { prints } = await openPaper({ page, context, baseURL }, (url) =>
    url.includes("/preview-questions")
      ? { body: { questions: [1, 2, 3].map((n) => ({ question_text: `Statement ${n}`, question_type: "true_false", options: ["True", "False"], correct_answer: "True", positive_marks: 2 })) } }
      : undefined
  );
  await fillSchool(page);
  await page.getByLabel("True / False").selectOption("1");
  await expect(page.locator("#totalMarks")).toHaveValue("1");
  await expect(page.locator("#paperDuration")).toHaveValue("1 Min");
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await page.getByRole("button", { name: "Back to Settings" }).click();
  await page.getByLabel("True / False").selectOption({ label: "Any 2 of 3" });
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1)).toMatchObject({ sectionAttempts: { true_false: 2 }, totalMarks: 4 });
});

test("edited questions keep their answers", async ({ page, context, baseURL }) => {
  const { prints } = await openPaper({ page, context, baseURL });
  await fillSchool(page);
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.locator("#paper-q-answer-0")).toHaveValue("Newton");
  await page.getByLabel("Question 1, Choice A").fill("The newton");
  await expect(page.locator("#paper-q-answer-0")).toHaveValue("The newton");
  await page.locator("#paper-q-answer-1").selectOption("False");
  await page.getByRole("button", { name: "Add Question" }).click();
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByText("Write the question.")).toBeVisible();
  await page.getByRole("button", { name: "Delete Question 3" }).click();
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1).questions.map((question) => question.correctAnswer)).toEqual(["The newton", "False"]);
});

test("a failed paper says why and keeps what was typed", async ({ page, context, baseURL }) => {
  let failing = "/preview-questions";
  await openPaper({ page, context, baseURL }, (url) =>
    failing && url.includes(failing) ? { refusal: "Add your own AI key first." } : undefined
  );
  await fillSchool(page);
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByText("Add your own AI key first.")).toBeVisible();
  failing = "/print";
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByText("The PDF could not be made")).toBeVisible();
  await page.getByRole("button", { name: "Back to Settings" }).click();
  await expect(page.locator("#instituteName")).toHaveValue("City College");
  await expect(page.getByText("Could not load this assessment")).toHaveCount(0);
});

test("questions can be written by hand when the AI fails", async ({ page, context, baseURL }) => {
  await openPaper({ page, context, baseURL }, (url) =>
    url.includes("/preview-questions") ? { refusal: "Add your own AI key first." } : undefined
  );
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await page.getByRole("button", { name: "Write Questions Myself" }).click();
  await expect(page.getByLabel("Question Text 2")).toHaveValue("");
});

/** Keeps saved papers the way the server does. */
function paperServer(papers = []) {
  return (url, request) => {
    const [, id, action] = /\/papers(?:\/(\d+))?(\/downloaded)?$/.exec(url) ?? [];
    if (!/\/papers/.test(url)) return undefined;
    const method = request.method();
    const paper = papers.find((candidate) => candidate.id === Number(id));
    if (method === "POST" && !id) {
      papers.push({ ...request.postDataJSON(), id: papers.length + 1, revision: 1, downloadedAt: null, updatedAt: "2026-12-31T09:00:00Z" });
      return papers.at(-1);
    }
    if (action) return Object.assign(paper, { downloadedAt: "2026-12-31T10:00:00Z" });
    if (method === "PUT") {
      if (request.postDataJSON().revision !== paper.revision) return { refusal: "Changed elsewhere.", status: 409 };
      return Object.assign(paper, request.postDataJSON(), { revision: paper.revision + 1 });
    }
    if (method === "DELETE") return papers.splice(papers.indexOf(paper), 1)[0];
    return paper ?? papers.map((saved) => ({ ...saved, questionCount: saved.questions.length }));
  };
}

test("a paper is kept, opens again without the AI, and is protected once downloaded", async ({ page, context, baseURL }) => {
  const papers = [];
  const { loads } = await openPaper({ page, context, baseURL }, paperServer(papers));
  await fillSchool(page);
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await page.getByLabel("Question Text 1").fill("What measures force?");
  // Closing right after typing still saves.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(papers).toHaveLength(1);
  expect(papers[0]).toMatchObject({ title: "Physics midterm", language: "en" });
  expect(papers[0].questions[0]).toMatchObject({ questionText: "What measures force?", correctAnswer: "Newton" });
  const asked = loads.length;

  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: "Open: Physics midterm" }).click();
  await expect(page.locator("#instituteName")).toHaveValue("City College");
  await page.locator("#className").fill("10-A");
  await expect.poll(() => papers[0].settings.className).toBe("10-A");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await page.getByRole("button", { name: "Download Paper" }).click();
  await expect(page.getByText(/^Downloaded on/)).toBeVisible();
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.getByLabel("Question Text 1")).toBeDisabled();
  await page.getByRole("button", { name: "Make a Copy" }).click();
  await page.getByLabel("Question Text 1").fill("Unit of energy?");
  await expect.poll(() => papers.length).toBe(2);
  await expect.poll(() => papers[1].questions[0].questionText).toBe("Unit of energy?");
  expect(papers[0].questions[0].questionText).toBe("What measures force?");
  expect(loads).toHaveLength(asked);
});

test("saved papers can be copied and deleted", async ({ page, context, baseURL }) => {
  const papers = [];
  const server = paperServer(papers);
  await openPaper({ page, context, baseURL }, server);
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: "Copy: Physics midterm" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Questions: 2" })).toHaveCount(2);
  for (const left of [1, 0]) {
    await page.getByRole("button", { name: "Delete: Physics midterm" }).first().click();
    await page.getByRole("button", { name: "Delete", exact: true }).last().click();
    await expect.poll(() => papers.length).toBe(left);
    await expect(page.getByText("Delete this paper?")).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: "Select Paper Language" })).toBeVisible();
});

test("a paper that cannot be saved says so and asks before closing", async ({ page, context, baseURL }) => {
  const papers = [];
  const server = paperServer(papers);
  let problem = { refusal: "The server is busy." };
  await openPaper({ page, context, baseURL }, (url, request) =>
    problem && url.includes("/papers") && request.method() !== "GET" ? problem : server(url, request)
  );
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.getByText("Not saved. The server is busy.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Keep Editing" }).click();
  problem = null;
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  papers[0].revision = 7;
  await page.getByLabel("Question Text 1").fill("Mine");
  await expect(page.getByText(/changed somewhere else/)).toBeVisible();
  await page.getByRole("button", { name: "Load Latest" }).click();
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.getByLabel("Question Text 1")).toHaveValue("Unit of force?");
});

test("questions can be moved, copied, deleted, brought back and replaced", async ({ page, context, baseURL }) => {
  let answer = { refusal: "The AI is busy." };
  const asked = [];
  await openPaper({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/replace")) {
      asked.push(request.postDataJSON());
      return answer;
    }
  });
  await page.getByRole("button", { name: "Edit Questions" }).click();
  const text = (number) => page.getByLabel(`Question Text ${number}`);
  await page.getByRole("button", { name: "Duplicate, Question 1" }).click();
  await expect(text(2)).toBeFocused();
  await text(2).fill("Unit of power?");
  await page.getByRole("button", { name: "Move Up, Question 2" }).click();
  await expect(text(1)).toHaveValue("Unit of power?");
  await expect(page.getByRole("button", { name: "Move Down, Question 1" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Move Down, Question 3" })).toBeDisabled();

  await page.getByRole("button", { name: "Delete Question 1" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(text(1)).toHaveValue("Unit of power?");
  await expect(text(3)).toHaveValue("Is light a wave?");

  const replace = page.getByRole("button", { name: "Replace with AI, Question 1" });
  await replace.click();
  await expect(page.getByText("The AI is busy.")).toBeVisible();
  await expect(text(1)).toHaveValue("Unit of power?");
  answer = { question_text: "Unit of charge?", question_type: "multiple_choice", options: ["Coulomb", "Volt"], correct_answer: "Coulomb", positive_marks: 9 };
  await replace.click();
  await expect(text(1)).toHaveValue("Unit of charge?");
  await expect(page.locator("#paper-q-marks-0")).toHaveValue("2");
  expect(asked[1]).toEqual({ questionType: "multiple_choice", language: "en", existing: ["Unit of power?", "Unit of force?", "Is light a wave?"] });
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(text(1)).toHaveValue("Unit of power?");
});

test("registering on the Students page does not enroll", async ({ page, context, baseURL }) => {
  const posts = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (request.method() === "POST") posts.push(new URL(url).pathname);
    if (url.endsWith("/enrolled-students")) return [];
    if (url.endsWith("/assessments")) return [physics];
  }, instructor);

  await page.goto("/instructor/students");
  await page.locator("#student-name").fill("Sana Ali");
  await page.locator("#student-email").fill("sana@example.test");
  await page.locator("#student-password").fill("Str0ng!Passw0rd");
  await page.locator("#student-confirmPassword").fill("Str0ng!Passw0rd");
  await page.getByRole("button", { name: "Register Student" }).click();

  await expect(page.getByText("Student registered successfully")).toBeVisible();
  expect(posts.filter((path) => path.endsWith("/register-student"))).toHaveLength(1);
  expect(posts.filter((path) => path.endsWith("/enroll"))).toHaveLength(0);
});

test("a slow list does not appear under another assessment", async ({ page, context, baseURL }) => {
  let physicsAnswered = false;
  await mockApi({ page, context, baseURL }, async (url) => {
    if (url.endsWith("/5/enrolled-students")) {
      await pause(1500);
      physicsAnswered = true;
      return [{ id: 9, name: "Physics Student", email: "p@example.test" }];
    }
    if (url.endsWith("/6/enrolled-students")) return [{ id: 10, name: "Biology Student", email: "b@example.test" }];
    if (url.endsWith("/assessments")) return [physics, biology];
  }, instructor);

  await page.goto("/instructor/students");
  await page.getByRole("tab", { name: /enroll/i }).click();
  await page.locator("select").filter({ hasText: "Biology quiz" }).first().selectOption("6");
  await expect(page.getByText("Biology Student").first()).toBeVisible();
  await expect.poll(() => physicsAnswered).toBe(true);
  await page.waitForTimeout(300);
  await expect(page.getByText("Biology Student").first()).toBeVisible();
  await expect(page.getByText("Physics Student")).toHaveCount(0);
});

test("deleting succeeds even when the figures cannot be refreshed", async ({ page, context, baseURL }) => {
  let deleted = false;
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (request.method() === "DELETE") {
      deleted = true;
      return {};
    }
    if (url.endsWith("/instructor-analytics")) return deleted ? { refusal: "Figures unavailable." } : { totalAssessments: 1 };
    if (url.endsWith("/assessments")) return [physics];
  }, instructor);

  await page.goto("/instructor/dashboard");
  await page.getByRole("button", { name: "More actions for Physics midterm" }).click();
  await page.getByRole("menuitem", { name: /delete/i }).click();
  await page.getByRole("dialog").getByRole("button", { name: /delete/i }).click();
  await expect(page.getByText("Assessment removed successfully")).toBeVisible();
});

test("dashboard figures that fail to load can be retried", async ({ page, context, baseURL }) => {
  let fail = true;
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/instructor-analytics")) return fail ? { refusal: "Figures unavailable." } : { totalAssessments: 37 };
    if (url.endsWith("/assessments")) return [physics];
  }, instructor);

  await page.goto("/instructor/dashboard");
  await expect(page.getByRole("heading", { name: "Could not load your figures" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("37")).toBeVisible();
});

test("failed sample questions show the reason and can be retried", async ({ page, context, baseURL }) => {
  let fail = true;
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/assessments/5")) return physics;
    if (url.includes("/preview-questions")) return { refusal: "Add your own AI key first." };
  }, instructor);
  // The preview puts its questions beside `success`, not under `data`.
  await page.route(/\/preview-questions/, (route) => {
    if (fail || route.request().method() === "OPTIONS") return route.fallback();
    return route.fulfill({
      headers: { "access-control-allow-origin": baseURL, "access-control-allow-credentials": "true" },
      json: { success: true, questions: [{ question_text: "Is light a wave?", question_type: "true_false", options: ["True", "False"], correct_answer: "True" }] },
    });
  });

  await page.goto("/instructor/assessments/5/preview");
  await page.getByRole("tab", { name: "Sample Assessment" }).click();
  await expect(page.getByText("Add your own AI key first.")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Is light a wave?")).toBeVisible();
});

test("results of a removed student stay listed and name the student", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, async (url) => {
    if (url.endsWith("/instructor-analytics/assessments")) return { refusal: "The list is unavailable." };
    if (url.endsWith("/assessment/5/students")) {
      return [{ studentId: 9, name: "Sana Ali", isEnrolled: false, status: "completed", percentage: 80, totalQuestions: 1, correctAnswers: 1 }];
    }
    if (url.includes("/student/9/") || url.includes("/questions")) {
      return { questions: [{ questionId: 1, questionText: "Is light a wave?", questionType: "true_false", studentAnswer: "True", correctAnswer: "True", isCorrect: true, score: 1, positiveMarks: 1 }] };
    }
  }, instructor);

  await page.goto("/instructor/assessments/5/analytics");
  // The assessment list failing does not hide the results.
  await expect(page.getByText("The list is unavailable.").first()).toBeVisible();
  await expect(page.getByText("Not enrolled").and(page.locator(":visible"))).toBeVisible();
  await page.getByRole("button", { name: /view answers of sana ali/i }).click();
  await expect(page.getByRole("heading", { name: "Answers by Sana Ali" })).toBeVisible();
});

test("a collapsed block with an error opens and takes the focus", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/assessments/5")) return { ...physics, question_blocks: [{ ...block, positive_marks: 1, negative_marks: -3 }] };
    if (url.endsWith("/assessments")) return [physics];
  }, instructor);

  await page.goto("/instructor/assessments/5/edit");
  await page.getByRole("button", { name: "Collapse question block 1" }).click();
  await expect(page.locator("#negativeMarks-0")).toHaveCount(0);
  await page.locator('input[name="title"]').fill("Physics final");
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator("#negativeMarks-0")).toBeFocused();
});

test("an assessment can be deleted from its own page", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (request.method() === "DELETE") return {};
    if (url.endsWith("/assessments/5")) return physics;
    if (url.endsWith("/assessments")) return [];
  }, instructor);

  await page.goto("/instructor/assessments/5");
  await expect(page.getByRole("link", { name: "Analytics" }).last()).toBeVisible();
  await page.getByRole("button", { name: /^More actions for/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /delete/i }).click();
  await expect(page).toHaveURL(/\/instructor\/assessments$/);
});
