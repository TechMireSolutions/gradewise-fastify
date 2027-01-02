import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { getExamTranslation } from "../src/utils/translations.js";
import { getMarkingText } from "../src/utils/markingRules.js";
import { instructor, mockApi, student } from "./mock-api.js";

test("a teacher sets up a long answer and reviews before students see it", async ({ page, context, baseURL }) => {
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
  const release = page.getByRole("group", { name: "When do students see their results?" });
  await expect(release).toHaveCount(0);

  await page.locator("#questionType-0").selectOption("long_answer");
  await expect(page.locator("#duration-0")).toHaveValue("1800");
  await page.getByRole("button", { name: "1h", exact: true }).click();
  await release.getByLabel("After I have reviewed each long answer").check();
  await openMore(page);
  const words = page.getByLabel("Most words in an answer");
  await words.fill("20");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByText("Enter a whole number from 50 to 3000.", { exact: true })).toBeVisible();
  await expect(words).toBeFocused();
  expect(saved).toHaveLength(0);

  await words.fill("800");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toMatchObject({
    longAnswerRelease: "after_review",
    questionBlocks: [{ questionType: "long_answer", durationPerQuestion: 3600, settings: { wordLimit: 800 } }],
  });
  expect(saved[0].questionBlocks[0].marking.criteria).toHaveLength(3);
});

const WORD = { en: "leaf", ur: "پتا" };

for (const language of ["en", "ur"]) {
  test(`a student is told when an answer gets too long, and can hand it in all the same (${language})`, async ({ page, context, baseURL }) => {
    const label = (key) => getExamTranslation(language, key);
    const count = (words) => label("wordCount").replace("{count}", words).replace("{limit}", 50);
    let submitted = null;
    await mockApi({ page, context, baseURL }, (url, request) => {
      if (url.endsWith("/start")) {
        return {
          attemptId: 77, status: "pending", language, durationSeconds: 7200, remainingSeconds: 7200,
          questions: [{
            id: 1, questionOrder: 0, questionType: "long_answer", questionText: "?", options: null, durationPerQuestion: 7200, positiveMarks: "10.00", negativeMarks: "0.00",
            marking: { criteria: [{ key: "facts", weight: 60 }, { name: "Style", weight: 40 }] }, wordLimit: 50,
          }],
        };
      }
      if (url.endsWith("/submit")) {
        submitted = request.postDataJSON();
        return { attemptId: 77, status: "completed", isResultHidden: true };
      }
    }, student);
    await page.goto("/student/assessments/5/take");
    await page.getByRole("button", { name: /start assessment/i }).click();

    await expect(page.getByText(getMarkingText(language).wordLimit.replace("{count}", 50))).toBeVisible();
    const answer = page.getByLabel(label("yourAnswer"));
    await answer.fill(Array(50).fill(WORD[language]).join(" "));
    await expect(page.getByText(count(50))).toBeVisible();
    const warning = page.getByRole("status").filter({ hasText: label("overWordLimit").replace("{limit}", 50) });
    await expect(warning).toHaveCount(0);
    await answer.press("End");
    await answer.pressSequentially(`\n\n${WORD[language]}`);
    await expect(page.getByText(count(51))).toBeVisible();
    await expect(warning).toBeVisible();

    await page.getByRole("button", { name: label("submitExam") }).first().click();
    await page.getByRole("button", { name: label("confirmSubmit") }).click();
    await expect.poll(() => submitted?.answers[0].answer.split(/\s+/).length).toBe(51);
    // The result stays hidden until the teacher has reviewed it.
    await expect(page).toHaveURL(/\/student\/?(dashboard)?$/);
  });
}

/** Two students who wait for a teacher. What is saved takes their answer off the list. */
async function openReviews({ page, context, baseURL }, { refusal = null, conflict = false } = {}) {
  const sent = [];
  let waiting = [[31, "Hina Ali", true], [32, "Omar Aziz", false]];
  const answer = ([attemptId, studentName, isUnsure]) => ({
    attemptId, studentName, isUnsure, studentId: attemptId, isOwn: false, completedAt: "2027-01-01T10:00:00Z", language: "en",
    questionId: 7, questionOrder: 2, questionType: "long_answer", questionText: "Discuss photosynthesis.", correctAnswer: "An outline.",
    rubricPoints: ["Light is needed"], positiveMarks: "10", wordLimit: 5, studentAnswer: "Plants make sugar out of light and air.", isCorrect: false, score: "6",
    criteriaToMark: [{ key: "facts", criterion: "Correct facts", maxMarks: 6 }, { criterion: "Style", maxMarks: 4 }],
    rubricBreakdown: {
      awardedScore: 6, maxScore: 10, feedback: "Good start.",
      criteria: [
        { key: "facts", criterion: "Correct facts", status: "partial", marks: 4, maxMarks: 6, comment: "Chlorophyll is missing." },
        { criterion: "Style", status: "partial", marks: 2, maxMarks: 4, comment: "Clear." },
      ],
    },
  });
  await mockApi({ page, context, baseURL }, (url, request) => {
    const [, attemptId, action] = /attempts\/(\d+)\/questions\/7\/(review|mark)$/.exec(url) ?? [];
    if (attemptId) {
      waiting = waiting.filter(([id]) => id !== Number(attemptId));
      if (conflict) return { refusal: "Someone has reviewed this answer already.", status: 409 };
      sent.push([Number(attemptId), action, request.postDataJSON()]);
      return {};
    }
    if (url.endsWith("/assessment/5/reviews")) return { body: { data: { total: waiting.length, isHolding: true, refusal, answers: waiting.map(answer) } } };
    if (url.endsWith("/instructor-analytics/assessments")) return [{ id: 5, title: "Biology", completedCount: 2, attemptCount: 2, toReview: 2 }];
    if (url.endsWith("/assessment/5/students")) {
      return [31, 32].map((id) => ({
        studentId: id, attemptId: id, name: id === 31 ? "Hina Ali" : "Omar Aziz", status: "completed", percentage: 60, score: "6", totalMarks: 10,
        totalQuestions: 1, correctAnswers: 0, toReview: waiting.some(([own]) => own === id) ? 1 : 0,
      }));
    }
  }, instructor);
  await page.goto("/instructor/assessments/5/analytics");
  await expect(page.getByRole("heading", { name: "To review (2)" })).toBeVisible();
  return sent;
}

test("a teacher confirms one mark and changes another", async ({ page, context, baseURL }) => {
  const sent = await openReviews({ page, context, baseURL });
  await expect(page.getByRole("button", { name: /Biology/ })).toContainText("2 to review");
  const first = page.getByRole("article", { name: "Question 3 of Hina Ali" });
  await expect(first).toContainText("The AI is unsure of this mark");
  await expect(first).toContainText("Chlorophyll is missing.");
  await expect(first).toContainText("8 words. Only the first 5 are marked.");
  const table = page.getByRole("region", { name: "Student results table" });
  await expect(table.getByText("1 to review")).toHaveCount(2);

  await page.getByRole("button", { name: "Confirm the mark of question 3 of Hina Ali" }).click();
  const heading = page.getByRole("heading", { name: "To review (1)" });
  await expect(heading).toBeFocused();
  await expect(first).toHaveCount(0);
  await expect(table.getByText("1 to review")).toHaveCount(1);

  await page.getByRole("button", { name: "Change the mark of question 3 of Omar Aziz" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Style").fill("3.5");
  await dialog.getByRole("button", { name: "Save mark" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /To review/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Biology/ })).not.toContainText("to review");
  expect(sent).toEqual([[31, "review", null], [32, "mark", { criteria: [4, 3.5] }]]);
});

test("an answer that a colleague has just reviewed leaves the list", async ({ page, context, baseURL }) => {
  const sent = await openReviews({ page, context, baseURL }, { conflict: true });
  await page.getByRole("button", { name: "Confirm the mark of question 3 of Hina Ali" }).click();
  await expect(page.getByText("Someone has reviewed this answer already.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "To review (1)" })).toBeVisible();
  expect(sent).toEqual([]);
});

test("whoever may not change marks can only read the answers", async ({ page, context, baseURL }) => {
  const refusal = "In your institute, only its owner and admins change marks.";
  await openReviews({ page, context, baseURL }, { refusal });
  await expect(page.getByText(refusal)).toBeVisible();
  await expect(page.getByRole("button", { name: /the mark of/ })).toHaveCount(0);
});

test("a long answer on paper keeps its model answer and word limit", async ({ page, context, baseURL }) => {
  const prints = [];
  const block = { id: 1, question_type: "long_answer", question_count: 1, duration_per_question: 1800, positive_marks: 10, negative_marks: 0, settings: { wordLimit: 400 } };
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/print")) prints.push(request.postDataJSON());
    if (url.includes("/preview-questions")) {
      return { body: { questions: [{ question_text: "Discuss.", question_type: "long_answer", correct_answer: "First point.\nSecond point.", word_limit: 400 }] } };
    }
    if (url.endsWith("/assessments/5")) {
      return { id: 5, title: "Biology", prompt: "Cells", language: "en", max_attempts: 1, external_links: [], question_blocks: [block] };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5");
  await expect(page.getByText("Up to 400 words").first()).toBeVisible();
  await page.getByRole("button", { name: "Print PDF" }).click();
  await page.getByRole("button", { name: /english/i }).nth(0).click();
  await page.locator("#instituteName").fill("City College");
  await page.locator("#teacherName").fill("Teacher");
  await page.getByRole("button", { name: "Edit Questions" }).click();
  await expect(page.getByLabel("Most words")).toHaveValue("400");
  await page.getByLabel("Most words").fill("250");
  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1).questions).toMatchObject([{ questionType: "long_answer", correctAnswer: "First point.\nSecond point.", wordLimit: 250 }]);
});
