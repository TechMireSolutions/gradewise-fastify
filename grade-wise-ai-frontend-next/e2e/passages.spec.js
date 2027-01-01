import { test, expect } from "@playwright/test";
import { getExamTranslation } from "../src/utils/translations.js";
import { instructor, mockApi, student } from "./mock-api.js";

const AYAH = "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ\n\nٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

test("a teacher adds passages, moves them and saves the questions about each", async ({ page, context, baseURL }) => {
  const saved = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/assessments") && request.method() === "POST") {
      saved.push(request.postDataJSON());
      return { id: 5, title: "Reading" };
    }
  }, instructor);
  await page.goto("/instructor/assessments/create");
  await page.locator("#title").fill("Reading");

  await page.getByRole("button", { name: "Add passage" }).click();
  const first = page.getByRole("region", { name: /^Passage 1/ });
  await expect(first).toBeFocused();
  // An assessment about a passage needs no other question.
  await page.getByRole("button", { name: "Remove question block 1" }).click();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByText("Paste the text that students read.", { exact: true })).toBeVisible();
  await expect(first.getByLabel("Text of the passage")).toBeFocused();
  expect(saved).toHaveLength(0);

  await first.getByLabel("Title (optional)").fill("Al-Fatihah");
  await first.getByLabel("Text of the passage").fill(AYAH);
  await first.getByRole("group", { name: "Add questions about passage 1" }).getByRole("button", { name: "True / False" }).click();

  await page.getByRole("button", { name: "Add passage" }).click();
  const second = page.getByRole("region", { name: /^Passage 2/ });
  await second.getByLabel("The AI writes it").check();
  await second.getByLabel("What should the AI write about?").fill("A river");
  await second.getByLabel("Length (words)").fill("20");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(second.getByLabel("Length (words)")).toBeFocused();
  await second.getByLabel("Length (words)").fill("300");

  await second.getByRole("button", { name: "Move passage 2 up" }).click();
  await expect(page.getByRole("region", { name: "Passage 2: Al-Fatihah" })).toBeVisible();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].passages).toEqual([
    { source: "ai", title: null, instructions: "A river", length: 300, pageFrom: null, pageTo: null },
    { source: "pasted", title: "Al-Fatihah", text: AYAH },
  ]);
  expect(saved[0].questionBlocks.map(({ questionType, passage }) => [questionType, passage])).toEqual([
    ["multiple_choice", 0],
    ["multiple_choice", 1],
    ["true_false", 1],
  ]);
});

test("a removed passage comes back with its questions", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, () => undefined, instructor);
  await page.goto("/instructor/assessments/create");
  await page.getByRole("button", { name: "Add passage" }).click();
  await page.getByLabel("Text of the passage").fill("The river rises in the mountains.");
  await page.getByRole("button", { name: "Remove passage 1 and its questions" }).click();
  await expect(page.getByRole("region", { name: /^Passage 1/ })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Question block 2" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByLabel("Text of the passage")).toHaveValue("The river rises in the mountains.");
  await expect(page.getByRole("region", { name: /^Passage 1/ }).getByRole("group", { name: "Question block 2" })).toBeVisible();
});

const question = (id, text, passage) => ({
  id, questionOrder: id - 1, questionType: "true_false", questionText: text, options: ["True", "False"], durationPerQuestion: 60, positiveMarks: "1.00", negativeMarks: "0.00", passage,
});
const LONG_TEXT = Array.from({ length: 60 }, (_, index) => `Line ${index + 1} of the passage about the river and its people.`).join("\n");
const startExam = (language) => (url) =>
  url.endsWith("/start") && {
    attemptId: 77, status: "pending", language, durationSeconds: 600, remainingSeconds: 600,
    questions: [question(1, "Plants need light.", null), question(2, "The river is long.", 0), question(3, "People live there.", 0), question(4, "The well is deep.", 1)],
    passages: [{ position: 0, title: "The River", text: LONG_TEXT }, { position: 1, title: null, text: "The well stood in the square." }],
  };

for (const language of ["en", "ur"]) {
  test(`a passage stays beside its questions where the student left it (${language})`, async ({ page, context, baseURL }) => {
    const label = (key, values) => getExamTranslation(language, key, values);
    await mockApi({ page, context, baseURL }, startExam(language), student);
    await page.goto("/student/assessments/5/take");
    await page.getByRole("button", { name: /start assessment/i }).click();
    await expect(page.getByText("Plants need light.")).toBeVisible();
    await expect(page.getByText("Line 1 of the passage")).toHaveCount(0);

    const next = page.getByRole("button", { name: label("nextQuestion") });
    await next.click();
    await expect(page.getByText(label("passageHint", { from: 2, to: 3 }))).toBeVisible();
    const text = page.getByRole("region", { name: "The River" }).last();
    const before = await text.boundingBox();
    const card = await page.getByText("The river is long.").boundingBox();
    expect(language === "ur" ? card.x + card.width <= before.x : card.x >= before.x + before.width).toBe(true);
    await text.focus();
    await page.keyboard.press("End");
    // The browser scrolls smoothly, so wait until it has arrived.
    await expect.poll(() => text.evaluate((area) => Math.ceil(area.scrollTop + area.clientHeight) >= area.scrollHeight)).toBe(true);
    const scrolled = await text.evaluate((area) => area.scrollTop);

    await next.click();
    await expect(page.getByText("People live there.")).toBeVisible();
    expect(await text.evaluate((area) => area.scrollTop)).toBe(scrolled);
    expect(await text.boundingBox()).toEqual(before);

    await next.click();
    await expect(page.getByRole("heading", { name: label("passage") })).toBeVisible();
    await expect(page.getByText(label("passageHintOne", { from: 4 }))).toBeVisible();
    await expect(page.getByText("Line 1 of the passage")).toHaveCount(0);
  });
}

test("on a phone a passage stands above the question and can be closed", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await mockApi({ page, context, baseURL }, startExam("en"), student);
  await page.goto("/student/assessments/5/take");
  await page.getByRole("button", { name: /start assessment/i }).click();
  await page.getByRole("button", { name: "Next Question" }).click();
  const line = page.getByText("Line 1 of the passage");
  await expect(line).toBeVisible();
  await expect(page.getByText("The river is long.")).toBeInViewport();
  await page.getByRole("button", { name: "Hide the passage" }).click();
  await expect(line).toBeHidden();
  await page.getByRole("button", { name: "Next Question" }).click();
  await expect(page.getByText("People live there.")).toBeVisible();
  await expect(line).toBeHidden();
  await page.getByRole("button", { name: "Show the passage" }).click();
  await expect(line).toBeVisible();
});

const block = (id, passage) => ({ id, question_type: "true_false", question_count: 1, duration_per_question: 60, positive_marks: 1, negative_marks: 0, passage });

test("the preview shows each passage before its questions, and says when one has no text", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.includes("/preview-questions")) {
      return { body: {
        questions: [{ question_text: "It rises in the north.", question_type: "true_false", options: ["True", "False"], passage: 0 }, { is_placeholder: true, question_type: "true_false", passage: 1 }],
        passages: [{ title: "The River", text: "It rises in the north." }, null], unwrittenCount: 1,
      } };
    }
    if (url.endsWith("/assessments/5")) return { id: 5, title: "Reading", prompt: "", language: "en", external_links: [], question_blocks: [block(1, 0), block(2, 1)], passages: [] };
  }, instructor);
  await page.goto("/instructor/assessments/5/preview");
  await page.getByRole("tab", { name: /sample assessment/i }).click();
  await expect(page.getByRole("region", { name: "Passage 1" })).toContainText("The River");
  await expect(page.getByText("There is no text for passage 2, so its questions could not be written.")).toBeVisible();
});

test("a passage is edited and printed with its questions", async ({ page, context, baseURL }) => {
  const prints = [];
  const replaced = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/print")) prints.push(request.postDataJSON());
    if (url.endsWith("/preview-questions/replace")) {
      replaced.push(request.postDataJSON());
      return { question_text: "A new one.", question_type: "true_false", options: ["True", "False"], correct_answer: "True" };
    }
    if (url.includes("/preview-questions")) {
      return { body: {
        questions: [
          { question_text: "Plain.", question_type: "true_false", options: ["True", "False"], correct_answer: "True", passage: null },
          { question_text: "About it.", question_type: "true_false", options: ["True", "False"], correct_answer: "True", passage: 0 },
        ],
        passages: [{ title: "The River", text: "It rises." }],
      } };
    }
    if (url.endsWith("/assessments/5")) {
      return { id: 5, title: "Reading", prompt: "x", language: "en", max_attempts: 1, external_links: [], question_blocks: [block(1, null), block(2, 0)], passages: [{ source: "ai", title: "The River", text: null, instructions: "A river", length: 200, page_from: null, page_to: null }] };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5");
  await expect(page.getByText("Written by AI · about 200 words")).toBeVisible();
  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: /english/i }).nth(0).click();
  await page.locator("#instituteName").fill("City College");
  await page.locator("#teacherName").fill("Teacher");
  await page.getByRole("button", { name: "Edit Questions" }).click();

  const passage = page.getByRole("region", { name: "Passage 1" });
  await passage.getByLabel("Text of the passage").fill("");
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(passage.getByText("Write the text of this passage.")).toBeVisible();
  await passage.getByLabel("Text of the passage").fill("It rises in the north.");
  await passage.getByRole("button", { name: /Replace/ }).click();
  await expect(passage.getByLabel("Question Text 2")).toHaveValue("A new one.");
  expect(replaced[0].passage).toEqual({ title: "The River", text: "It rises in the north." });

  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1).passages).toEqual([{ title: "The River", text: "It rises in the north." }]);
  expect(prints.at(-1).questions.map(({ questionText, passage: place }) => [questionText, place])).toEqual([["Plain.", undefined], ["A new one.", 0]]);
});
