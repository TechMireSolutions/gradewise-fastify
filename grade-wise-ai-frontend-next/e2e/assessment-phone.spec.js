import { test, expect } from "@playwright/test";
import { CREATE, createServer } from "./assessment-form.js";

test.use({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });

const block = (page, number) => page.getByRole("group", { name: `Question block ${number}`, exact: true });
const barOf = (page) => page.getByRole("group", { name: "Totals and saving" });

async function openCreate({ page, context, baseURL }) {
  const server = createServer();
  await server.open({ page, context, baseURL });
  await page.goto(CREATE);
  await expect(page.locator("#title")).toBeVisible();
  return server;
}

const expectNoSidewaysScroll = async (page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

test("the bar is alone at the bottom edge, on one line even with issues", async ({ page, context, baseURL }) => {
  const server = await openCreate({ page, context, baseURL });
  await expect(page.getByRole("navigation", { name: "Mobile quick navigation" })).toHaveCount(0);
  const bar = barOf(page);
  const box = await bar.boundingBox();
  expect(box.y + box.height).toBeCloseTo(740, 0);
  expect([box.x, box.width]).toEqual([0, 375]);

  await bar.getByRole("button", { name: "Create Assessment" }).tap();
  const issues = bar.getByRole("button", { name: "2 issues to fix" });
  await expect(issues).toHaveText("2 issues to fix");
  const [issuesBox, createBox] = [await issues.boundingBox(), await bar.getByRole("button", { name: "Create Assessment" }).boundingBox()];
  expect(issuesBox.y).toBeCloseTo(createBox.y, 0);
  expect(server.state.created).toHaveLength(0);
  await expectNoSidewaysScroll(page);

  // Everywhere else the navigation is there.
  await page.goto("/instructor/assessments");
  await expect(page.getByRole("navigation", { name: "Mobile quick navigation" })).toBeVisible();
});

test("a block is moved, copied and removed from its menu", async ({ page, context, baseURL }) => {
  await openCreate({ page, context, baseURL });
  await page.getByRole("button", { name: /Balanced Midterm/ }).tap();
  const more = (number) => page.getByRole("button", { name: `More actions for question block ${number}`, exact: true });
  const title = (number) => block(page, number).getByRole("heading");
  expect((await block(page, 1).boundingBox()).height).toBeLessThan(95);
  const first = await title(1).textContent();

  await more(1).tap();
  await expect(page.getByRole("menuitem", { name: "Move up" })).toBeDisabled();
  await page.getByRole("menuitem", { name: "Move down" }).tap();
  await expect(block(page, 2)).toBeFocused();
  await expect(title(2)).toHaveText(first.replace("#1", "#2"));

  // With the keyboard: the focus goes into the menu, and back to its button with Escape.
  await more(2).press("Enter");
  await expect(page.getByRole("menuitem", { name: "Move up" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Remove" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(more(2)).toBeFocused();

  await more(2).press("Enter");
  await page.getByRole("menuitem", { name: "Duplicate" }).tap();
  await expect(block(page, 4)).toBeVisible();
  await more(3).tap();
  await page.getByRole("menuitem", { name: "Remove" }).tap();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(block(page, 4)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).tap();
  await expect(block(page, 4)).toBeVisible();
});

test("questions are added from a list, to the exam and to a passage", async ({ page, context, baseURL }) => {
  await openCreate({ page, context, baseURL });
  const add = page.getByRole("button", { name: "Add a question block", exact: true });
  await add.tap();
  const dialog = page.getByRole("dialog", { name: "Add a question block" });
  await expect(dialog.getByRole("button", { name: /^True \/ False/ })).toBeVisible();
  // Closed without choosing, the button has the focus again.
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();

  await add.tap();
  await dialog.getByRole("button", { name: /^True \/ False/ }).tap();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#questionType-1")).toBeFocused();
  await expect(page.locator("#questionType-1")).toHaveValue("true_false");

  await page.getByRole("button", { name: "Add passage" }).tap();
  const passage = page.getByRole("region", { name: "Passage 1" });
  await expect(passage).toBeVisible();
  await passage.getByRole("button", { name: "Add a question block", exact: true }).tap();
  await dialog.getByRole("button", { name: /^Short Answer/ }).tap();
  await expect(passage.getByRole("heading", { name: /Short Answer/ })).toBeVisible();
  await passage.getByRole("button", { name: "More actions for passage 1" }).tap();
  await expect(page.getByRole("menuitem")).toHaveText(["Move up", "Move down", "Remove"]);
  await page.keyboard.press("Escape");
  await expectNoSidewaysScroll(page);
});

test("suggestions open on request, and an empty link has no buttons", async ({ page, context, baseURL }) => {
  const server = await openCreate({ page, context, baseURL });
  const phrase = page.getByRole("button", { name: "Test common misconceptions and edge cases." });
  await expect(phrase).toBeHidden();
  await page.getByRole("button", { name: "Suggestions" }).tap();
  await phrase.tap();
  await expect(page.locator("#prompt")).toHaveValue("Test common misconceptions and edge cases.");

  const check = page.getByRole("button", { name: "Check resource link 1" });
  const remove = page.getByRole("button", { name: "Remove resource link 1" });
  await expect(check).toBeHidden();
  await expect(remove).toBeHidden();
  await page.locator("#external-link-0").fill("https://example.com/guide");
  await expect(check).toBeVisible();
  await expect(remove).toBeVisible();

  // Return closes the keyboard and does not create the assessment.
  await page.locator("#title").fill("Biology");
  await page.keyboard.press("Enter");
  await expect(page.locator("#title")).not.toBeFocused();
  expect(server.state.created).toHaveLength(0);
});

test("a link to an error far down the page lands on its field", async ({ page, context, baseURL }) => {
  await openCreate({ page, context, baseURL });
  await page.getByRole("button", { name: /Comprehensive Exam/ }).tap();
  await page.getByRole("button", { name: "Expand all" }).tap();
  await page.locator("#questionCount-4").fill("0");
  await barOf(page).getByRole("button", { name: "Create Assessment" }).tap();
  await expect(page.locator("#title")).toBeFocused();
  await expect(page.locator("#title")).toBeInViewport({ ratio: 1 });
  await barOf(page).getByRole("button", { name: "2 issues to fix" }).tap();
  await page.getByRole("button", { name: /^Block 5 · Questions/ }).tap();
  const field = page.locator("#questionCount-4");
  await expect(field).toBeFocused();
  // Once the page has stopped moving, the field is between the two bars.
  await expect
    .poll(async () => {
      const before = await field.boundingBox();
      await page.waitForTimeout(200);
      const after = await field.boundingBox();
      return before.y === after.y && after.y > 65 && after.y + after.height < (await barOf(page).boundingBox()).y;
    })
    .toBe(true);
});

test("after creating, the questions are offered first", async ({ page, context, baseURL }) => {
  await openCreate({ page, context, baseURL });
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells.");
  await barOf(page).getByRole("button", { name: "Create Assessment" }).tap();
  const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  const tops = [];
  for (const name of ["Preview Questions", "Enroll Students", "All Assessments", "Create Another"]) {
    tops.push((await dialog.getByRole("button", { name }).boundingBox()).y);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await dialog.getByRole("button", { name: "Preview Questions" }).tap();
  await expect(page).toHaveURL(/\/preview\?tab=questions$/);
});
