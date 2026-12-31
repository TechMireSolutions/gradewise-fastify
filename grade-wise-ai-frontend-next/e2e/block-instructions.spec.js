import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const block = { id: 1, question_type: "short_answer", question_count: 2, duration_per_question: 60, positive_marks: 2, negative_marks: 0 };
const guided = { ...block, id: 2, question_type: "true_false", instructions: "Use misconceptions", difficulty: "hard", page_from: 4, page_to: 9 };
const assessment = {
  id: 5, title: "Physics midterm", prompt: "Cover chapters one to three.", language: "en", max_attempts: 1,
  is_executed: false, external_links: [], question_blocks: [block, guided],
};

async function openForm({ page, context, baseURL }, path) {
  const saved = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (["POST", "PUT"].includes(request.method())) saved.push(request.postDataJSON());
    if (url.endsWith("/assessments/5")) return assessment;
    if (url.endsWith("/assessments")) return request.method() === "POST" ? assessment : [assessment];
  }, instructor);
  await page.goto(path);
  return saved;
}

const aiOptions = (page, number) => page.getByRole("group", { name: `AI options for block ${number}` });

test("each new block has its own instructions, difficulty and pages", async ({ page, context, baseURL }) => {
  const saved = await openForm({ page, context, baseURL }, "/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  const first = aiOptions(page, 1);
  await expect(first.getByLabel("From PDF page")).toHaveCount(0);

  // Opened with the keyboard, the box takes the focus.
  await first.getByRole("button", { name: "Add AI instructions" }).press("Enter");
  const box = first.getByLabel("AI instructions for this block");
  await expect(box).toBeFocused();
  await page.keyboard.type("Ask about enzymes.");
  await first.getByRole("button", { name: "Use common mistakes as the wrong options." }).click();
  await expect(box).toHaveValue("Ask about enzymes.\nUse common mistakes as the wrong options.");
  await first.getByLabel("Difficulty").selectOption("hard");

  // Pages appear with a PDF link, and an impossible range is refused.
  await page.locator("#external-link-0").fill("https://drive.google.com/file/d/abc/view");
  await first.getByLabel("From PDF page").fill("40");
  await first.getByLabel("To PDF page").fill("12");
  await first.getByLabel("To PDF page").blur();
  await expect(first.getByText("The last page cannot come before the first page.")).toBeVisible();
  await first.getByLabel("To PDF page").fill("65");

  await page.getByRole("button", { name: "Duplicate question block 1" }).click();
  await aiOptions(page, 2).getByLabel("AI instructions for this block").fill("Ask about cells.");
  await page.getByRole("button", { name: "Collapse question block 1" }).click();
  await expect(page.getByText(/Hard · PDF pages 40–65 · AI instructions/).first()).toBeVisible();

  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].questionBlocks).toMatchObject([
    { instructions: "Ask about enzymes.\nUse common mistakes as the wrong options.", difficulty: "hard", pageFrom: 40, pageTo: 65 },
    { instructions: "Ask about cells.", difficulty: "hard", pageFrom: 40, pageTo: 65 },
  ]);
});

test("the exam needs no instructions when every block has its own, and a template asks before replacing them", async ({ page, context, baseURL }) => {
  const saved = await openForm({ page, context, baseURL }, "/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.locator("#prompt-error")).toBeVisible();
  await aiOptions(page, 1).getByRole("button", { name: "Add AI instructions" }).click();
  await page.locator("#instructions-0").fill("Ask about enzymes.");
  await expect(page.locator("#prompt-error")).toHaveCount(0);

  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Keep my blocks" }).click();
  await expect(page.locator("#instructions-0")).toHaveValue("Ask about enzymes.");

  // The draft outlives a reload.
  await page.waitForFunction(() => Object.values(sessionStorage).some((value) => value.includes("enzymes")));
  await page.reload();
  await expect(page.locator("#instructions-0")).toHaveValue("Ask about enzymes.");
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(page.getByText("Assessment Created!")).toBeVisible();
  expect(saved).toHaveLength(1);

  await page.goto("/instructor/assessments/create");
  await aiOptions(page, 1).getByRole("button", { name: "Add AI instructions" }).click();
  await page.locator("#instructions-0").fill("Gone soon");
  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Replace blocks" }).click();
  await expect(page.locator("#instructions-0")).toHaveCount(0);
});

test("saved instructions are shown, and can be edited", async ({ page, context, baseURL }) => {
  const saved = await openForm({ page, context, baseURL }, "/instructor/assessments/5");
  await expect(page.getByText("Use misconceptions").first()).toBeVisible();
  await expect(page.getByText("PDF pages 4–9").first()).toBeVisible();

  await page.goto("/instructor/assessments/5/edit");
  const second = aiOptions(page, 2);
  await expect(second.getByLabel("AI instructions for this block")).toHaveValue("Use misconceptions");
  await expect(second.getByLabel("From PDF page")).toHaveValue("4");
  await second.getByLabel("AI instructions for this block").fill("");
  await second.getByLabel("Difficulty").selectOption("");
  await page.locator('button[type="submit"]').click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].questionBlocks[1]).toMatchObject({ instructions: null, difficulty: null, pageFrom: 4, pageTo: 9 });
});
