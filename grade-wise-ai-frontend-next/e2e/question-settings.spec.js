import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { getExamTranslation } from "../src/utils/translations.js";
import { getMarkingText } from "../src/utils/markingRules.js";
import { instructor, mockApi, student } from "./mock-api.js";

test("a teacher sets the style, blanks, extra items and thinking level", async ({ page, context, baseURL }) => {
  const saved = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/assessments") && request.method() === "POST") {
      saved.push(request.postDataJSON());
      return { id: 5, title: "Biology" };
    }
  }, instructor);
  await page.goto("/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells");
  const save = async () => {
    await page.getByRole("button", { name: "Create Assessment" }).click();
    await expect.poll(() => saved.length).toBe(1);
  };

  await openMore(page);
  await expect(page.locator("#options-0")).toBeVisible();
  await page.getByLabel("Question style").selectOption({ label: "Assertion and reason" });
  await expect(page.locator("#options-0")).toHaveCount(0);
  await expect(page.getByText("the same four choices")).toBeVisible();

  await page.locator("#questionType-0").selectOption("matching");
  await expect(page.getByLabel("Extra items in Column B")).toHaveValue("1");

  await page.locator("#questionType-0").selectOption("fill_in_the_blank");
  await page.getByLabel("Blanks per question").selectOption({ label: "3" });
  await expect(page.getByLabel("Accepted answers")).toBeVisible();
  await page.getByLabel("Word bank").selectOption({ label: "Yes, students choose the words" });
  await expect(page.getByLabel("Accepted answers")).toHaveCount(0);
  await expect(page.getByText("Taken only when no blank is right.")).toBeVisible();

  await page.getByLabel("Thinking level").selectOption("application");
  await expect(page.getByText("so check the preview")).toBeVisible();
  await expect(page.getByRole("region", { name: /blueprint summary/ })).toContainText("Application:");

  await save();
  expect(saved[0].questionBlocks[0]).toMatchObject({
    questionType: "fill_in_the_blank",
    settings: { blanks: 3, wordBank: true },
    thinkingLevel: "application",
  });
});

for (const { language, text, words, left, right } of [
  { language: "en", text: "The ____ makes ____.", words: ["salt", "leaf", "sugar", "root"], left: ["Heart", "Lung"], right: ["Blood", "Breath", "Bone"] },
  { language: "ur", text: "____ میں ____ بنتی ہے۔", words: ["نمک", "پتے", "شکر", "جڑ"], left: ["دل", "پھیپھڑا"], right: ["خون", "سانس", "ہڈی"] },
]) {
  test(`a student uses a word bank and sees extra items (${language})`, async ({ page, context, baseURL }) => {
    const label = (key) => getExamTranslation(language, key);
    const notes = getMarkingText(language);
    let submitted = null;
    await mockApi({ page, context, baseURL }, (url, request) => {
      if (url.endsWith("/start")) {
        const question = (id, questionType, own) => ({
          id, questionOrder: id, questionType, durationPerQuestion: 300, positiveMarks: "2.00", negativeMarks: "0.50", ...own,
        });
        return {
          attemptId: 77, status: "pending", language, durationSeconds: 900, remainingSeconds: 900,
          questions: [
            question(1, "fill_in_the_blank", { questionText: text, options: words, marking: { acceptsSameMeaning: true } }),
            question(2, "matching", { questionText: "?", options: [JSON.stringify({ leftItems: left, rightItems: right })], marking: { perPair: true } }),
          ],
        };
      }
      if (url.endsWith("/submit")) {
        submitted = request.postDataJSON().answers;
        return { attemptId: 77, status: "completed", pendingGradingCount: 0 };
      }
    }, student);
    await page.goto("/student/assessments/5/take");
    await page.getByRole("button", { name: /start assessment/i }).click();

    await expect(page.getByText(notes.wordBank)).toBeVisible();
    await expect(page.getByText(notes.eachBlank)).toBeVisible();
    const bank = page.getByRole("list", { name: label("wordBank") });
    await expect(bank.getByRole("listitem")).toHaveText(words);
    const first = page.getByLabel(`${label("missingWord")} 1`);
    // By keyboard only.
    await first.focus();
    await first.press("ArrowDown");
    await first.selectOption(words[1]);
    await page.getByLabel(`${label("missingWord")} 2`).selectOption(words[2]);
    await expect(bank.getByRole("listitem").nth(1)).toHaveCSS("text-decoration-line", "line-through");

    await page.getByRole("button", { name: label("nextQuestion") }).first().click();
    await expect(page.getByText(notes.extraItems)).toBeVisible();
    const board = page.getByTestId("matching-renderer");
    for (const item of [...left, ...right]) await expect(board.getByText(item, { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: label("submitExam") }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: label("confirmSubmit") }).click();
    await expect.poll(() => submitted?.[0]).toMatchObject({ questionId: 1, answer: JSON.stringify([words[1], words[2]]) });
  });
}

test("a paper keeps its word bank, blanks and extra items", async ({ page, context, baseURL }) => {
  const prints = [];
  const block = { id: 1, question_type: "matching", question_count: 1, duration_per_question: 60, positive_marks: 2, negative_marks: 0 };
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/print")) prints.push(request.postDataJSON());
    if (url.includes("/preview-questions")) {
      return {
        body: {
          questions: [
            { question_text: "The ____ makes ____.", question_type: "fill_in_the_blank", options: ["salt", "leaf", "sugar", "root"], correct_answer: '["leaf","sugar"]' },
            { question_text: "Match.", question_type: "matching", left_items: ["Heart", "Lung"], right_items: ["Blood", "Breath"], extra_items: ["Bone"], correct_answer: '{"Heart":"Blood","Lung":"Breath"}' },
          ],
        },
      };
    }
    if (url.endsWith("/assessments/5")) {
      return { id: 5, title: "Biology", prompt: "Cells", language: "en", max_attempts: 1, external_links: [], question_blocks: [block] };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5");
  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: /english/i }).nth(0).click();
  await page.locator("#instituteName").fill("City College");
  await page.locator("#teacherName").fill("Teacher");
  await page.getByRole("button", { name: "Edit Questions" }).click();

  await expect(page.locator("#paper-q-answer-0")).toHaveValue("leaf | sugar");
  await page.getByLabel("Question 1, Word C").fill("starch");
  await expect(page.locator("#paper-q-answer-0")).toHaveValue("leaf | starch");
  await expect(page.getByLabel("Extra item 1", { exact: true })).toHaveValue("Bone");
  await page.getByRole("button", { name: "Add Extra Item" }).click();
  await page.getByLabel("Extra item 2", { exact: true }).fill("Skin");

  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1).questions).toMatchObject([
    { options: ["salt", "leaf", "starch", "root"], correctAnswer: '["leaf","starch"]' },
    { rightItems: ["Blood", "Breath"], extraItems: ["Bone", "Skin"] },
  ]);
});
