import { test, expect } from "@playwright/test";
import { getExamTranslation } from "../src/utils/translations.js";
import { instructor, mockApi } from "./mock-api.js";

const CODE = String.raw`$\frac{1}{2}x^2 + 3$`;
const SHOWN = "(1/2)x² + 3";
const LEFT = ["$H_2O$", "$x^2 - 1$"];
const RIGHT = [String.raw`$\theta \leq \pi$`, String.raw`$\sqrt{x} = 3$`];

/** Checks that the formula is drawn from left to right, whatever the direction of the page. */
async function expectFormula(scope, formula) {
  const shown = scope.locator("bdi", { hasText: formula }).filter({ visible: true }).first();
  await expect(shown).toBeVisible();
  const starts = await shown.evaluate((element, text) => {
    const node = element.firstChild;
    const from = node.data.indexOf(text);
    return Array.from(text, (character, offset) => {
      const index = from + offset;
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return character.trim() ? range.getBoundingClientRect().left : null;
    }).filter((left) => left !== null);
  }, formula);
  expect(starts).toEqual(starts.toSorted((a, b) => a - b));
}

const expectNoCode = (page) => expect(page.getByRole("main")).not.toContainText(/\$|\\|\^/);

for (const { language, solve, fill } of [
  { language: "en", solve: "Solve", fill: "Complete" },
  { language: "ar", solve: "احسب", fill: "أكمل" },
]) {
  test(`formula code reads as formulas and is submitted unchanged (${language})`, async ({ page, context, baseURL }) => {
    const label = (key) => getExamTranslation(language, key);
    const choices = [CODE, "$x^2 - 5$"];
    const matchingAnswer = JSON.stringify([[LEFT[0], RIGHT[0]]]);
    let submitted = null;

    await mockApi({ page, context, baseURL }, (url, request) => {
      if (url.endsWith("/start")) {
        const question = (id, questionType, questionText, more) => ({
          id, questionOrder: id, questionType, questionText, options: null, durationPerQuestion: 300, ...more,
        });
        return {
          attemptId: 77, status: "pending", language, durationSeconds: 900, remainingSeconds: 900,
          questions: [
            question(1, "multiple_choice", `${solve} ${CODE}.`, { options: choices }),
            question(2, "fill_in_the_blank", `${fill} $x^2 + ____ = {{blank}}$.`),
            question(3, "matching", solve, { options: [JSON.stringify({ leftItems: LEFT, rightItems: RIGHT })] }),
          ],
        };
      }
      if (url.endsWith("/submit")) {
        submitted = request.postDataJSON().answers;
        return { attemptId: 77, status: "completed", pendingGradingCount: 0 };
      }
      if (url.endsWith("/submissions/77")) {
        return {
          language,
          report: {
            assessment: { title: "Physics", teacherName: "Sara" },
            student: { name: "Ali" },
            result: { questions: 2, correct: 2, partial: 0, wrong: 0, blank: 0, grading: 0, marksEarned: 2, marksLost: 0, totalMarks: 2, score: 2, percentage: 100, isPassed: null },
          },
          results: [
            { questionId: 1, questionType: "multiple_choice", questionText: `${solve} ${CODE}.`, options: choices, studentAnswer: CODE, correctAnswer: CODE, isCorrect: true, score: 1 },
            { questionId: 3, questionType: "matching", questionText: solve, options: [], studentAnswer: matchingAnswer, correctAnswer: matchingAnswer, isCorrect: true, score: 1 },
          ],
        };
      }
      if (url.includes("/student-analytics/")) return [];
    });

    await page.goto("/student/assessments/5/take");
    await page.locator("#exam-language").selectOption(language);
    await page.getByRole("button", { name: label("start") }).click();

    const next = page.getByRole("button", { name: label("next") }).first();
    await expectFormula(page.locator("p"), SHOWN);
    await expectFormula(page.getByRole("button", { name: /^A\./ }), SHOWN);
    await expectNoCode(page);
    await page.getByRole("button", { name: /^A\./ }).click();
    await expect(page.getByRole("button", { name: /^A\./ })).toHaveAttribute("aria-pressed", "true");
    await next.click();

    // "x² + [1] = [2]" keeps its order around the text boxes.
    const blanks = page.getByRole("textbox");
    await expect(blanks).toHaveCount(2);
    await blanks.nth(0).fill("a^2");
    await blanks.nth(1).fill("9");
    const start = (await page.getByText("x² +").boundingBox()).x;
    const [first, second] = [(await blanks.nth(0).boundingBox()).x, (await blanks.nth(1).boundingBox()).x];
    expect(start).toBeLessThan(first);
    expect(first).toBeLessThan(second);
    await next.click();

    await expectFormula(page.getByTestId("matching-renderer"), "x² - 1");
    await expectNoCode(page);
    await page.getByRole("button", { name: /: H₂O$/ }).press("Enter");
    await page.getByRole("button", { name: /: θ ≤ π$/ }).click();
    await page.getByRole("button", { name: label("submitExam") }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: label("confirmSubmit") }).click();

    await expect.poll(() => submitted).toEqual([
      { questionId: 1, answer: CODE },
      { questionId: 2, answer: JSON.stringify(["a^2", "9"]) },
      { questionId: 3, answer: matchingAnswer },
    ]);

    await expect(page).toHaveURL(/\/student\/analytics\?attempt=77/);
    const review = page.getByRole("article", { name: "Question 1" });
    await expect(review.getByText(SHOWN)).toHaveCount(4);
    await expectFormula(review, SHOWN);
    // The report needs a font with maths symbols, which the PDF's own fonts lack.
    const [report] = await Promise.all([
      page.waitForEvent("download"),
      page.waitForResponse((response) => response.url().endsWith("/fonts/DejaVuSans.ttf") && response.ok()),
      page.getByRole("button", { name: /report/i }).first().click(),
    ]);
    expect(report.suggestedFilename()).toMatch(/^Gradewise_Report_.*\.pdf$/);
    await expect(page.getByRole("article", { name: "Question 2" }).getByText("H₂O - θ ≤ π")).toHaveCount(2);
    await expectNoCode(page);
  });
}

test("the instructor's preview shows formulas as students see them", async ({ page, context, baseURL }) => {
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.includes("/preview-questions")) {
      return { body: { questions: [
        { question_text: `احسب ${CODE}.`, question_type: "multiple_choice", options: [CODE, "$x^2 - 5$"], correct_answer: CODE },
        { question_text: "صل", question_type: "matching", left_items: LEFT, right_items: RIGHT, correct_answer: JSON.stringify({ [LEFT[0]]: RIGHT[0], [LEFT[1]]: RIGHT[1] }) },
      ] } };
    }
    if (url.endsWith("/assessments/5")) {
      return { id: 5, title: "Physics", prompt: "Cover chapters one to three.", language: "ar", is_executed: true, external_links: [], question_blocks: [] };
    }
  }, instructor);

  await page.goto("/instructor/assessments/5/preview");
  await page.getByRole("tab", { name: "Sample Assessment" }).click();
  await expectFormula(page.locator("p"), SHOWN);
  await expectFormula(page.getByRole("button", { name: /^A/ }), SHOWN);
  await expectFormula(page.getByTestId("matching-preview"), "√x = 3");
  await expectNoCode(page);
});
