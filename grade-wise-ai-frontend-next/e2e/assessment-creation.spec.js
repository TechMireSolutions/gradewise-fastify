import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const CREATE = "/instructor/assessments/create";
const PDF = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view";
const saved = {
  id: 5, title: "Physics midterm", prompt: "Cover waves.", language: "en", max_attempts: 1, revision: 3, is_executed: true, external_links: [],
  question_blocks: [{ id: 11, question_type: "short_answer", question_count: 2, duration_per_question: 60, positive_marks: 2, negative_marks: 0 }],
};

/** A small server that keeps drafts, templates and assessments, shared by every browser that is given it. */
function createServer() {
  const state = { draft: null, templates: [], created: [], updates: [], draftSaves: 0, answers: {} };
  const now = () => new Date().toISOString();
  const respond = (url, request) => {
    const method = request.method();
    const path = new URL(url).pathname.replace(/^.*\/api/, "");
    const body = () => request.postDataJSON();
    const custom = state.answers[`${method} ${path}`]?.(body);
    if (custom) return custom;

    if (path === "/assessment-drafts/mine") {
      if (method === "GET") return state.draft ?? { body: { data: null } };
      if (method === "DELETE") state.draft = null;
      if (method === "PUT") {
        const { content, revision } = body();
        if (state.draft && state.draft.revision !== revision) return { refusal: "This draft was changed somewhere else.", status: 409 };
        state.draftSaves += 1;
        state.draft = { content, revision: (state.draft?.revision ?? 0) + 1, updatedAt: now() };
        return { revision: state.draft.revision, updatedAt: state.draft.updatedAt };
      }
      return {};
    }
    const [, templateId] = /^\/assessment-templates(?:\/(\d+))?$/.exec(path) ?? [null, null];
    if (path.startsWith("/assessment-templates")) {
      if (method === "GET") return state.templates;
      if (method === "DELETE") state.templates = state.templates.filter(({ id }) => id !== Number(templateId));
      if (method === "PUT") state.templates = state.templates.map((item) => (item.id === Number(templateId) ? { ...item, ...body() } : item));
      if (method === "POST") {
        if (state.templates.some(({ name }) => name === body().name)) return { refusal: "You already have a template with this name.", status: 409 };
        state.templates = [...state.templates, { id: state.templates.length + 1, ...body(), updatedAt: now() }];
      }
      return {};
    }
    if (path === "/assessments" && method === "POST") {
      state.created.push(body());
      return { ...saved, title: body().title };
    }
    if (path === "/assessments") return [saved];
    if (path === "/assessments/5" && method === "PUT") {
      state.updates.push(body());
      return saved;
    }
    if (path === "/assessments/5") return saved;
  };
  return { state, open: (fixtures) => mockApi(fixtures, respond, instructor) };
}

const block = (page, number) => page.getByRole("group", { name: `Question block ${number}`, exact: true });

test("a link is checked on leaving it, and one that cannot be read says why", async ({ page, context, baseURL }) => {
  const server = createServer();
  let checks = 0;
  server.state.answers["POST /assessments/check-link"] = (body) => {
    checks += 1;
    return body().url === PDF
      ? { ok: true, type: "pages", name: "Biology.pdf", pageCount: 212, readablePages: 208 }
      : { ok: false, reason: "private", message: "This link is private.", isTemporary: false };
  };
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#external-link-0").fill("https://example.com/private");
  await page.locator("#external-link-0").blur();
  await expect(page.getByText("This link is private.")).toBeVisible();
  await expect(page.getByText("The AI has nothing to write questions from.")).toBeVisible();

  await page.locator("#external-link-0").fill(PDF);
  await page.locator("#external-link-0").blur();
  await expect(page.getByText(/“Biology.pdf” · 212 pages, 208 readable/)).toBeVisible();
  await expect(page.getByText("The AI has nothing to write questions from.")).toHaveCount(0);
  await page.getByLabel("To PDF page").fill("300");
  await expect(page.getByText("“Biology.pdf” has only 212 pages.")).toBeVisible();

  // Leaving it again does not download it again. The button does.
  await page.locator("#external-link-0").focus();
  await page.locator("#external-link-0").blur();
  expect(checks).toBe(2);
  await page.getByRole("button", { name: "Check again resource link 1" }).click();
  await expect.poll(() => checks).toBe(3);

  // A folder and a repeated link are errors, and stop saving.
  await page.getByRole("button", { name: "Add Link" }).click();
  await expect(page.locator("#external-link-1")).toBeFocused();
  await page.locator("#external-link-1").fill("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.locator("#external-link-1-error")).toContainText("This is a folder.");
  await page.locator("#external-link-1").fill(PDF);
  await expect(page.locator("#external-link-1-error")).toContainText("the same as link 1");
  expect(server.state.created).toHaveLength(0);
});

test("a failed link does not stop saving, and the preview opens on the questions", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.state.answers["POST /assessments/check-link"] = () => ({ ok: false, reason: "private", message: "This link is private.", isTemporary: false });
  server.state.answers["GET /assessments/5/preview-questions"] = () => ({
    body: {
      questions: [
        { question_text: "Is light a wave?", question_type: "true_false", options: ["True", "False"] },
        { question_text: "Question 2 (true_false)", question_type: "true_false", is_placeholder: true },
      ],
      unwrittenCount: 1,
      pageCoverage: { pagesAvailable: 1, pagesUsed: 1, warning: "The PDF has fewer pages than questions." },
      failedLinks: [{ url: "https://example.com/private", reason: "private", message: "This link is private." }],
    },
  });
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#external-link-0").fill("https://example.com/private");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await page.getByRole("button", { name: "Preview Questions" }).click();

  await expect(page.getByText("Is light a wave?")).toBeVisible();
  await expect(page.getByText("Question 2 could not be written.")).toBeVisible();
  await expect(page.getByText("Question 2 (true_false)")).toHaveCount(0);
  await expect(page.getByText("This link is private.")).toBeVisible();
  await expect(page.getByText("The PDF has fewer pages than questions.")).toBeVisible();
  await expect(page.getByText("The AI could not write 1 of 2 questions.")).toBeVisible();
  expect(server.state.draft).toBeNull();
});

test("templates replace each other but never the instructor's own text, and Undo brings everything back", async ({ page, context, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await expect(page.locator("#prompt")).toHaveValue(/diagnostic quiz/);
  await expect(page.locator("#maxAttempts")).toHaveValue("2");
  await page.getByRole("button", { name: /Balanced Midterm/ }).click();
  await expect(page.locator("#prompt")).toHaveValue(/balanced midterm/);
  await expect(page.locator("#maxAttempts")).toHaveValue("1");

  await page.locator("#prompt").fill("My own rules");
  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await expect(page.locator("#prompt")).toHaveValue("My own rules");
  await expect(page.getByText("Your own instructions for the exam were kept.")).toBeVisible();
  await expect(block(page, 3)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(block(page, 3)).toBeVisible();

  await page.getByRole("button", { name: "Reset form" }).click();
  await expect(page.locator("#prompt")).toHaveValue("");
  await expect(page.locator("#title")).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#prompt")).toHaveValue("My own rules");
});

test("blocks are added, moved and removed with the keyboard, and errors stay with their block", async ({ page, context, baseURL }) => {
  await createServer().open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.getByRole("button", { name: "Matching", exact: true }).press("Enter");
  await expect(page.locator("#questionType-1")).toBeFocused();
  await page.locator("#questionCount-1").fill("500");
  await page.locator("#questionCount-1").blur();
  await expect(page.locator("#questionCount-1")).toHaveValue("500");
  await expect(page.locator("#questionCount-1-error")).toHaveText("Enter a whole number from 1 to 50.");

  await page.getByRole("button", { name: "Move question block 2 up" }).press("Enter");
  await expect(block(page, 1)).toBeFocused();
  await expect(page.locator("#questionCount-0-error")).toBeVisible();
  await expect(page.locator("#questionCount-1-error")).toHaveCount(0);

  await page.getByRole("button", { name: "Remove question block 1" }).press("Enter");
  await expect(block(page, 1)).toBeFocused();
  await expect(page.locator("#questionType-0")).toHaveValue("multiple_choice");
  await page.keyboard.press("Control+z");
  await expect(page.locator("#questionType-0")).toHaveValue("matching");
  await expect(block(page, 1)).toBeFocused();
});

test("an own template is saved, used, renamed and deleted", async ({ page, context, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Ask about enzymes.");
  await page.locator("#questionCount-0").fill("7");
  await page.getByRole("button", { name: "Save as template" }).click();
  await expect(page.getByLabel("Template name")).toHaveValue("Biology");
  await page.getByLabel("Template name").fill("Weekly quiz");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(server.state.templates[0].content).toMatchObject({ prompt: "Ask about enzymes.", maxAttempts: 1, questionBlocks: [{ questionCount: 7 }] });
  // Enter in the dialog must not send the assessment form around it.
  expect(server.state.created).toHaveLength(0);

  await page.getByRole("button", { name: "Save as template" }).click();
  await page.getByLabel("Template name").fill("Weekly quiz");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("You already have a template with this name.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).last().click();

  await page.getByRole("button", { name: "Reset form" }).click();
  await page.getByRole("button", { name: /^Weekly quiz/ }).click();
  await expect(page.locator("#prompt")).toHaveValue("Ask about enzymes.");
  await expect(page.locator("#questionCount-0")).toHaveValue("7");
  await expect(page.locator("#title")).toHaveValue("");

  await page.getByRole("button", { name: "Rename template Weekly quiz" }).click();
  await page.getByLabel("Template name").fill("Monthly quiz");
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByRole("button", { name: "Delete template Monthly quiz" }).click();
  await page.getByRole("button", { name: "Delete template", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My templates" })).toHaveCount(0);
});

test("a draft continues in another browser, and a conflict asks which one to keep", async ({ page, context, browser, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.evaluate(() => sessionStorage.setItem("gradewise_create_assessment_draft_v1", JSON.stringify({ formState: { title: "Someone else's" } })));
  await page.reload();
  await expect(page.locator("#title")).toHaveValue("");
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);

  await page.locator("#title").fill("Biology");
  await page.locator("#external-link-0").fill("https://example.com/book");
  await expect(page.getByText("Draft saved")).toBeVisible();

  const otherContext = await browser.newContext({ baseURL });
  const other = await otherContext.newPage();
  await server.open({ page: other, context: otherContext, baseURL });
  await other.goto(CREATE);
  await expect(other.locator("#title")).toHaveValue("Biology");
  await expect(other.locator("#external-link-0")).toHaveValue("https://example.com/book");
  await other.locator("#title").fill("Biology from home");
  await expect.poll(() => server.state.draft.content.formState.title).toBe("Biology from home");

  await page.locator("#title").fill("Biology at school");
  await expect(page.getByRole("dialog")).toContainText("“Biology from home”");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Choose a draft" }).click();
  await page.getByRole("button", { name: "Keep what is here" }).click();
  await expect.poll(() => server.state.draft.content.formState.title).toBe("Biology at school");

  await other.locator("#title").fill("Third version");
  await other.getByRole("button", { name: "Use the other draft" }).click();
  await expect(other.locator("#title")).toHaveValue("Biology at school");
  await otherContext.close();
});

test("a draft that could not be saved is tried again, and is deleted once the assessment exists", async ({ page, context, baseURL }) => {
  const server = createServer();
  let isDown = true;
  server.state.answers["PUT /assessment-drafts/mine"] = () => (isDown ? { networkError: true } : undefined);
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Enzymes");
  await expect(page.getByText(/Draft not saved\..*Trying again shortly\./)).toBeVisible();
  isDown = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("Draft saved")).toBeVisible();

  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByText("Assessment Created!")).toBeVisible();
  expect(server.state.draft).toBeNull();
  await page.getByRole("button", { name: "Create Another" }).click();
  await expect(page.locator("#title")).toHaveValue("");
  await page.locator("#title").fill("Second");
  await expect.poll(() => server.state.draft?.content.formState.title).toBe("Second");
  expect(server.state.created).toHaveLength(1);
});

test("a draft that was stored although no answer arrived is not taken for someone else's", async ({ page, context, baseURL }) => {
  const server = createServer();
  let losesAnswer = true;
  server.state.answers["PUT /assessment-drafts/mine"] = (body) => {
    if (!losesAnswer) return undefined;
    losesAnswer = false;
    server.state.draft = { content: body().content, revision: 1, updatedAt: new Date().toISOString() };
    return { networkError: true };
  };
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await expect(page.getByText(/Draft not saved/)).toBeVisible();
  await page.locator("#title").fill("Biology 2");
  await expect.poll(() => server.state.draft.content.formState.title).toBe("Biology 2");
  await expect(page.getByText("Draft saved")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("editing tells about finished attempts and never silently replaces someone else's changes", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.state.answers["PUT /assessments/5"] = (body) =>
    body().revision === undefined ? undefined : { refusal: "This assessment was changed somewhere else since you opened it.", status: 409 };
  await server.open({ page, context, baseURL });
  await page.goto("/instructor/assessments/5/edit");
  await expect(page.getByText("Students have already taken this exam.")).toBeVisible();
  await page.locator("#title").fill("My title");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.getByRole("button", { name: "Load the latest" }).click();
  await expect(page.locator("#title")).toHaveValue("Physics midterm");

  await page.locator("#title").fill("My title");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.getByRole("button", { name: "Save mine anyway" }).click();
  await expect.poll(() => server.state.updates.length).toBe(1);
  expect(server.state.updates[0]).toMatchObject({ title: "My title", questionBlocks: [{ id: 11 }] });
  expect(server.state.updates[0]).not.toHaveProperty("revision");
});
