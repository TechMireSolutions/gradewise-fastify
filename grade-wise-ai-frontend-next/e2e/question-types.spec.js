import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { getExamTranslation } from "../src/utils/translations.js";
import { getMarkingText } from "../src/utils/markingRules.js";
import { instructor, mockApi, student } from "./mock-api.js";

test("a teacher sets up multiple select, ordering, categorizing and numerical questions", async ({ page, context, baseURL }) => {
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
  const create = page.getByRole("button", { name: "Create Assessment" });
  const type = page.locator("#questionType-0");

  await openMore(page);
  // Three options are enough for multiple choice, but not for several right answers.
  await page.locator("#options-0").fill("3");
  await type.selectOption("multiple_select");
  await expect(page.locator("#options-0")).toHaveValue("5");
  await page.locator("#options-0").fill("3");
  await create.click();
  await expect(page.getByText("Enter a whole number from 4 to 6.", { exact: true })).toBeVisible();
  expect(saved).toHaveLength(0);

  await type.selectOption("categorizing");
  await page.getByLabel("Groups per question").selectOption({ label: "4" });
  await page.getByLabel("Items to sort").selectOption({ label: "10" });
  await expect(page.getByText("Taken only when no item is in the right group.")).toBeVisible();

  await type.selectOption("ordering");
  await expect(page.getByLabel("Items per question")).toHaveValue("2");

  await type.selectOption("numerical");
  await page.getByLabel("Accepted numbers").selectOption({ label: "Within an amount" });
  const amount = page.getByLabel("Amount (±)");
  await amount.fill("0");
  await create.click();
  await expect(page.getByText("Enter a number above 0, up to 1,000,000.", { exact: true })).toBeVisible();
  await expect(amount).toBeFocused();
  await amount.fill("0.5");
  await create.click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].questionBlocks[0]).toMatchObject({
    questionType: "numerical",
    settings: null,
    marking: { margin: { kind: "amount", value: 0.5 } },
  });
});

const TEXTS = {
  en: { choices: ["Iron", "Neon", "Gold", "Iodine"], steps: ["Rain", "Clouds", "River", "Vapour"], items: ["Cat", "Hen", "Dog"], groups: ["Mammals", "Birds"], number: "19.6" },
  ur: { choices: ["لوہا", "نیون", "سونا", "آیوڈین"], steps: ["بارش", "بادل", "دریا", "بخارات"], items: ["بلی", "مرغی", "کتا"], groups: ["ممالیہ", "پرندے"], number: "۱۹٫۶" },
};

for (const language of ["en", "ur"]) {
  test(`a student answers the new types by keyboard, tap and drag (${language})`, async ({ page, context, baseURL }) => {
    const { choices, steps, items, groups, number } = TEXTS[language];
    const label = (key) => getExamTranslation(language, key);
    const notes = getMarkingText(language);
    let submitted = null;
    await mockApi({ page, context, baseURL }, (url, request) => {
      if (url.endsWith("/start")) {
        const question = (id, questionType, options, marking) => ({
          id, questionOrder: id, questionType, questionText: `? ${id}`, options, marking, durationPerQuestion: 300, positiveMarks: "2.00", negativeMarks: "0.50",
        });
        return {
          attemptId: 77, status: "pending", language, durationSeconds: 900, remainingSeconds: 900,
          questions: [
            question(1, "multiple_select", choices, { partial: true }),
            question(2, "ordering", steps, { partial: true }),
            question(3, "categorizing", [JSON.stringify({ leftItems: items, rightItems: groups })], { partial: true }),
            question(4, "numerical", ["m"], { margin: { kind: "percent", value: 1 } }),
          ],
        };
      }
      if (url.endsWith("/submit")) {
        submitted = request.postDataJSON().answers;
        return { attemptId: 77, status: "completed", pendingGradingCount: 0 };
      }
    }, student);
    // Without smooth scrolling, and only once the page stands still: a press during a scroll misses the item.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const pickUp = async (item) => {
      let last = null;
      await expect
        .poll(async () => {
          const before = last;
          await item.hover();
          last = (await item.boundingBox()).y;
          return last === before;
        }, { intervals: [100] })
        .toBe(true);
      await page.mouse.down();
      // As long as a person holds it. Only then do some systems start to drag text.
      await page.waitForTimeout(400);
    };
    await page.goto("/student/assessments/5/take");
    await page.getByRole("button", { name: /start assessment/i }).click();
    const next = () => page.getByRole("button", { name: label("nextQuestion") }).first().click();

    // Several choices, by keyboard.
    await expect(page.getByText(notes.eachChoice)).toBeVisible();
    const choice = (text) => page.getByRole("checkbox", { name: text });
    for (const text of [choices[2], choices[1], choices[0]]) await choice(text).press("Space");
    await choice(choices[1]).press("Space");
    await expect(choice(choices[1])).not.toBeChecked();
    await next();

    // Ordering: the focus stays on the button of the item that moves.
    const rows = page.getByTestId("ordering-board").getByRole("listitem");
    await expect(rows).toHaveText(steps.map((step) => new RegExp(step)));
    const up = page.getByRole("button", { name: `${label("moveUp")}: ${steps[3]}` });
    await up.press("Enter");
    await expect(up).toBeFocused();
    await up.press("Enter");
    await expect(rows.nth(1)).toContainText(steps[3]);
    // By mouse: the last row to the top.
    await pickUp(rows.nth(3).getByText(steps[2]));
    const top = await rows.nth(0).boundingBox();
    await page.mouse.move(top.x + top.width / 2, top.y + 2, { steps: 8 });
    await page.mouse.up();
    await expect(rows).toHaveText([steps[2], steps[0], steps[3], steps[1]].map((step) => new RegExp(step)));
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
    await next();

    // Sorting: by keyboard, then by mouse, and back out again.
    // Pressing selected text makes the browser drag the text, which must not get in the way.
    await page.evaluate(() => getSelection().selectAllChildren(document.body));
    const board = page.getByTestId("sorting-board");
    const group = (index) => board.getByRole("region", { name: groups[index] });
    await board.getByRole("button", { name: items[0], exact: true }).press("Enter");
    await group(0).getByRole("button").first().press("Enter");
    await expect(group(0)).toContainText(items[0]);
    for (const item of [items[1], items[2]]) {
      await pickUp(board.getByRole("button", { name: item, exact: true }));
      const box = await group(1).boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
      await page.mouse.up();
      await expect(group(1)).toContainText(item);
    }
    await expect(board.getByText(label("allSorted"))).toBeVisible();
    await board.getByRole("button", { name: `${label("takeOut")}: ${items[2]}` }).click();
    await expect(board.getByRole("button", { name: items[2], exact: true })).toBeFocused();
    await next();

    // A number: a word is pointed out, and digits of the language are fine.
    const field = page.getByLabel(label("yourAnswer"));
    await field.fill("abc");
    await field.blur();
    await expect(page.getByText(label("notANumber"))).toBeVisible();
    await field.fill(number);
    await field.blur();
    await expect(page.getByText(label("numberHint"))).toBeVisible();

    await page.getByRole("button", { name: label("submitExam") }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: label("confirmSubmit") }).click();
    await expect.poll(() => submitted?.map(({ answer }) => answer)).toEqual([
      JSON.stringify([choices[0], choices[2]]),
      JSON.stringify([steps[2], steps[0], steps[3], steps[1]]),
      JSON.stringify({ [items[0]]: groups[0], [items[1]]: groups[1] }),
      number,
    ]);
  });
}

test("a paper with the new types can be edited and printed", async ({ page, context, baseURL }) => {
  const prints = [];
  const block = { id: 1, question_type: "ordering", question_count: 1, duration_per_question: 60, positive_marks: 2, negative_marks: 0 };
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/print")) prints.push(request.postDataJSON());
    if (url.includes("/preview-questions")) {
      return {
        body: {
          questions: [
            { question_text: "Metals?", question_type: "multiple_select", options: ["Iron", "Neon", "Gold", "Iodine"], correct_answer: '["Iron","Gold"]' },
            { question_text: "Order.", question_type: "ordering", options: ["c", "a", "b"], correct_answer: '["a","b","c"]' },
            { question_text: "Sort.", question_type: "categorizing", options: ['{"leftItems":["Cat","Hen"],"rightItems":["Birds","Mammals"]}'], correct_answer: '{"Cat":"Mammals","Hen":"Birds"}' },
            { question_text: "How far?", question_type: "numerical", options: ["m"], correct_answer: "19.6" },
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

  await expect(page.getByRole("checkbox", { name: "C. Gold" })).toBeChecked();
  await page.getByLabel("Question 1, Choice C").fill("Silver");
  await page.getByRole("checkbox", { name: "B. Neon" }).check();
  await page.getByRole("checkbox", { name: "A. Iron" }).uncheck();
  await expect(page.getByLabel("Question 2, Item 1")).toHaveValue("a");
  await page.getByLabel("Question 2, Item 3").fill("z");
  await page.getByLabel("Group 2", { exact: true }).fill("Animals with fur");
  await page.getByRole("button", { name: "Add Item" }).last().click();
  await page.getByLabel("Item 3", { exact: true }).fill("Owl");
  await page.getByLabel("Group of item 3").selectOption("Birds");
  await page.getByLabel("Unit").fill("metres");

  await page.getByRole("button", { name: "Preview Paper" }).click();
  await expect(page.getByRole("button", { name: "Download Paper" })).toBeEnabled();
  expect(prints.at(-1).questions).toMatchObject([
    { options: ["Iron", "Neon", "Silver", "Iodine"], correctAnswer: '["Neon","Silver"]' },
    { options: ["a", "b", "z"], correctAnswer: '["a","b","z"]' },
    { leftItems: ["Cat", "Hen", "Owl"], rightItems: ["Birds", "Animals with fur"], correctAnswer: '{"Cat":"Animals with fur","Hen":"Birds","Owl":"Birds"}' },
    { options: ["metres"], correctAnswer: "19.6" },
  ]);
});
