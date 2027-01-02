import { test, expect } from "@playwright/test";
import { CREATE, createServer, openMore, saved } from "./assessment-form.js";

const PDF = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view";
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
  await openMore(page);
  await page.getByLabel("To PDF page").fill("300");
  await expect(page.getByText("“Biology.pdf” has only 212 pages.")).toBeVisible();

  // Leaving it again does not download it again. The button does.
  await page.locator("#external-link-0").focus();
  await page.locator("#external-link-0").blur();
  expect(checks).toBe(2);
  await page.getByRole("button", { name: "Check again resource link 1" }).click();
  await expect.poll(() => checks).toBe(3);

  // A folder and a repeated link are errors, and stop saving.
  await page.getByRole("button", { name: "Add link" }).click();
  await expect(page.locator("#external-link-1")).toBeFocused();
  await page.locator("#external-link-1").fill("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.locator("#external-link-1-error")).toContainText("This is a folder.");
  await page.locator("#external-link-1").fill(PDF);
  await expect(page.locator("#external-link-1-error")).toContainText("the same as link 1");
  expect(server.state.created).toHaveLength(0);
});

const analysis = { parts: 49, words: 7_800, terms: 17, facts: 42, reasons: 28 };
const suggestion = (page) => page.getByRole("region", { name: "Suggested questions" });

test("checked links suggest the questions, which replace the blocks only when used", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.state.answers["POST /assessments/check-link"] = (body) =>
    body().url === PDF
      ? { ok: true, type: "pages", name: "Biology.pdf", pageCount: 40, readablePages: 40, skippedPages: 3, analysis }
      : { ok: true, type: "text", name: "Short page", analysis: { parts: 3, words: 400, terms: 1, facts: 0, reasons: 0 } };
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await expect(suggestion(page)).toHaveCount(0);
  await page.locator("#external-link-0").fill(PDF);
  await page.locator("#external-link-0").blur();
  await expect(page.getByText("40 pages, all readable · 49 usable parts · 3 pages of contents or references left out")).toBeVisible();

  const total = page.getByLabel("Total questions");
  await expect(total).toHaveValue("20");
  await expect(suggestion(page).getByText("42 sentences with numbers or dates")).toBeVisible();
  await expect(block(page, 2)).toHaveCount(0);

  // The types follow the total, and the total follows the types.
  await total.fill("900");
  await total.blur();
  await expect(total).toHaveValue("49");
  await total.fill("10");
  await suggestion(page).getByLabel("Multiple Choice").fill("12");
  await suggestion(page).getByLabel("True / False").fill("0");
  await suggestion(page).getByLabel("Short Answer").fill("5");
  await suggestion(page).getByLabel("Fill in the Blank").fill("");
  await suggestion(page).getByLabel("Matching").fill("0");
  await expect(total).toHaveValue("17");
  await page.getByRole("button", { name: "Use these 17 questions" }).click();
  await expect(page.locator("#questionCount-0")).toHaveValue("12");
  await expect(page.locator("#questionType-1")).toHaveValue("short_answer");
  await expect(page.locator("#questionCount-1")).toHaveValue("5");
  await expect(block(page, 3)).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#questionCount-0")).toHaveValue("5");
  await expect(block(page, 2)).toHaveCount(0);

  // Too little content for the questions is said, and does not stop anything.
  await page.locator("#external-link-0").fill("https://example.com/short");
  await page.locator("#external-link-0").blur();
  await expect(total).toHaveValue("3");
  await expect(suggestion(page).getByText(/ask for 5 questions, but your links have enough text for about 3/)).toBeVisible();
});

test("the links of a saved assessment are analysed on request", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.state.answers["GET /assessments/5"] = () => ({ ...saved, external_links: [PDF, "https://example.com/a"] });
  let checks = 0;
  server.state.answers["POST /assessments/check-link"] = () => {
    checks += 1;
    return { ok: true, type: "text", name: "Cells", analysis };
  };
  await server.open({ page, context, baseURL });
  await page.goto("/instructor/assessments/5/edit");
  await suggestion(page).getByRole("button", { name: "Analyse links" }).click();
  await expect(suggestion(page).getByText("Your links have 98 usable parts, each enough for one question")).toBeVisible();
  await expect(page.getByLabel("Total questions")).toHaveValue("25");
  await expect(page.locator("#questionCount-0")).toHaveValue("2");
  expect(checks).toBe(2);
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
      pageCoverage: { unit: "parts", available: 1, used: 1, warning: "The PDF has fewer pages than questions." },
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

  await page.getByRole("button", { name: "Clear form" }).click();
  await expect(page.locator("#prompt")).toHaveValue("");
  await expect(page.locator("#title")).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#prompt")).toHaveValue("My own rules");
});

test("Enter in a field does not create the assessment, and the button does", async ({ page, context, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#prompt").fill("Cover waves.");
  await page.locator("#title").fill("Physics");
  for (const field of ["#title", "#maxAttempts", "#questionCount-0", "#external-link-0"]) await page.locator(field).press("Enter");
  // A new line is still a new line in the instructions.
  await page.locator("#prompt").press("End");
  await page.locator("#prompt").press("Enter");
  await expect(page.locator("#prompt")).toHaveValue("Cover waves.\n");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(server.state.created).toHaveLength(0);

  await page.getByRole("button", { name: "Create Assessment" }).press("Enter");
  await expect(page.getByRole("dialog", { name: "Assessment created" })).toBeVisible();
  expect(server.state.created).toHaveLength(1);
});

test("a template gives a list of closed blocks, which open one by one or together", async ({ page, context, baseURL }) => {
  await createServer().open({ page, context, baseURL });
  await page.goto(CREATE);
  // A new block shows the few things that matter, and the rest on request.
  await expect(page.locator("#positiveMarks-0")).toBeVisible();
  await expect(page.locator("#negativeMarks-0")).toHaveCount(0);
  await openMore(page);
  await expect(page.locator("#negativeMarks-0")).toBeVisible();

  await page.getByRole("button", { name: /Balanced Midterm/ }).click();
  await expect(block(page, 3)).toBeVisible();
  await expect(page.locator("[id^=questionCount-]")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Totals and saving" })).toContainText("15 questions · 21 marks · 18m");
  await block(page, 2).getByRole("heading").click();
  await expect(page.locator("#questionCount-1")).toHaveValue("4");
  await expect(page.locator("[id^=questionCount-]")).toHaveCount(1);

  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(page.locator("[id^=questionCount-]")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(page.locator("[id^=questionCount-]")).toHaveCount(3);

  // Undo brings the first block back as it was, with its options open.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#negativeMarks-0")).toBeVisible();
});

for (const [name, viewport] of [["desktop", { width: 1280, height: 800 }], ["phone", { width: 375, height: 740 }]]) {
  test(`the bar stays in view and leads to every error (${name})`, async ({ page, context, baseURL }) => {
    await page.setViewportSize(viewport);
    const server = createServer();
    await server.open({ page, context, baseURL });
    await page.goto(CREATE);
    const bar = page.getByRole("group", { name: "Totals and saving" });
    await expect(bar).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: /Comprehensive Exam/ }).click();
    await page.locator("#title").fill("Physics");
    await page.getByRole("button", { name: "Expand all" }).click();
    await page.locator("#questionCount-4").fill("0");
    await page.locator("#duration-0").fill("15");
    await bar.getByRole("button", { name: "Create Assessment" }).click();
    await expect(page.locator("#duration-0")).toBeFocused();
    await bar.getByRole("button", { name: "2 issues to fix" }).click();
    await bar.getByRole("button", { name: /^Block 5 · Questions/ }).click();
    await expect(page.locator("#questionCount-4")).toBeFocused();
    await expect(page.locator("#questionCount-4")).toBeInViewport({ ratio: 1 });
    await page.locator("#questionCount-4").fill("2");
    await expect(bar.getByRole("button", { name: "1 issue to fix" })).toBeVisible();
    expect(server.state.created).toHaveLength(0);

    // Going on with Tab never leaves the focus behind the bar or the phone's navigation.
    await page.locator("#title").focus();
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      const isHidden = await page.evaluate(() => {
        const field = document.activeElement;
        const bar = document.querySelector('[aria-label="Totals and saving"]');
        if (!field || field === document.body || bar.contains(field) || !field.closest("form")) return false;
        return field.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1;
      });
      expect(isHidden, `field ${i + 1}`).toBe(false);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

test("the title and source come first, and the issues follow the order of the page", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await createServer().open({ page, context, baseURL });
  await page.goto(CREATE);
  await expect(page.locator("#title")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("form").getByRole("heading", { level: 2 })).toHaveText([
    "Assessment details",
    "Source",
    "Quick-start templates",
    "Question blocks",
    "Attempts and times",
    "Question mix",
  ]);

  // The instructions are above the templates and the attempts far below, so the message tells about them.
  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await expect(page.getByText("applied. It also filled in the AI instructions and set the number of attempts to 2.")).toBeVisible();

  await page.getByRole("button", { name: "Expand question block 1" }).click();
  await page.locator("#maxAttempts").fill("0");
  await page.locator("#questionCount-0").fill("0");
  await page.locator("#external-link-0").fill("not a link");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.locator("#title")).toBeFocused();
  const issues = page.locator("#form-errors").getByRole("button");
  const tops = [];
  for (const id of ["title", "external-link-0", "questionCount-0", "maxAttempts"]) {
    // The list closes when an issue is chosen.
    await page.getByRole("button", { name: "4 issues to fix" }).click();
    await expect(issues).toHaveCount(4);
    await issues.nth(tops.length).click();
    await expect(page.locator(`#${id}`)).toBeFocused();
    await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
    tops.push(await page.locator(`#${id}`).evaluate((field) => field.getBoundingClientRect().top + scrollY));
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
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

  await page.getByRole("button", { name: "Clear form" }).click();
  await page.getByRole("button", { name: /^Weekly quiz/ }).click();
  await expect(page.locator("#prompt")).toHaveValue("Ask about enzymes.");
  await page.getByRole("button", { name: "Expand question block 1" }).click();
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
  await expect(page.getByText("Assessment created")).toBeVisible();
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

test("a template alone leaves the AI without a subject, which is said but never stops saving", async ({ page, context, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  const warning = page.getByText("The AI knows only the title and general instructions.");
  const bar = page.getByRole("group", { name: "Totals and saving" });
  await expect(bar).toContainText("Still needed: title, source");
  await expect(warning).toHaveCount(0);

  const template = page.getByRole("button", { name: /Balanced Midterm/ });
  await expect(template).toContainText("1 attempt");
  await expect(template).toContainText("-0.25 per wrong MCQ");
  await template.click();
  await expect(bar).toContainText("Still needed: title");
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "Test common misconceptions and edge cases." }).click();
  await expect(warning).toBeVisible();

  const prompt = await page.locator("#prompt").inputValue();
  await page.locator("#prompt").fill(`${prompt} Cover photosynthesis.`);
  await expect(warning).toHaveCount(0);
  await page.locator("#prompt").fill(prompt);
  await expect(warning).toBeVisible();

  await page.locator("#title").fill("Photosynthesis");
  await expect(bar).not.toContainText("Still needed");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByText("is saved. Look at sample questions first")).toBeVisible();
  expect(server.state.created).toHaveLength(1);
});

test("an assessment that no student can start yet says so once it is created", async ({ page, context, baseURL }) => {
  const server = createServer();
  server.state.answers["POST /assessments/check-link"] = () => ({ ok: false, reason: "private", message: "This link is private.", isTemporary: false });
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#external-link-0").fill(PDF);
  await page.locator("#external-link-0").blur();
  await expect(page.getByText("This link is private.")).toBeVisible();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByRole("dialog").getByText("Students cannot start it yet")).toBeVisible();
});

test("the time for a question is typed in minutes and seconds, and sent in seconds", async ({ page, context, baseURL }) => {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Enzymes");
  const time = page.getByRole("group", { name: "Time per question" });
  const [minutes, seconds] = [time.getByLabel("Minutes"), time.getByLabel("Seconds")];
  await expect(minutes).toHaveValue("1");
  await expect(seconds).toHaveValue("0");

  // An empty field stays empty while typing, and going on to the seconds does not fill it in.
  await minutes.fill("");
  await expect(minutes).toHaveValue("");
  await minutes.press("Tab");
  await expect(seconds).toBeFocused();
  await seconds.fill("90");
  await expect(seconds).toHaveValue("90");
  await seconds.press("Tab");
  await expect(minutes).toHaveValue("1");
  await expect(seconds).toHaveValue("30");
  await expect(time.getByRole("button", { name: "1.5m" })).toHaveAttribute("aria-pressed", "true");

  await minutes.fill("11");
  await seconds.press("Tab");
  await expect(page.locator("#duration-0-error")).toHaveText("Enter 30s to 10m, in whole seconds.");
  await time.getByRole("button", { name: "2m" }).click();
  await expect(minutes).toHaveValue("2");
  await expect(seconds).toHaveValue("0");
  await seconds.fill("15");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => server.state.created.length).toBe(1);
  expect(server.state.created[0].questionBlocks[0].durationPerQuestion).toBe(135);
});
