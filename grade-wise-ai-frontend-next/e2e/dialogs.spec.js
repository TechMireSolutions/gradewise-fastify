import { test, expect } from "@playwright/test";
import { CREATE, createServer, openMore, saved } from "./assessment-form.js";

const set = { id: 1, name: "Essay style", questionType: "short_answer", positiveMarks: "2.00", negativeMarks: "0.00", marking: null };
const template = {
  id: 1, name: "Weekly",
  content: { prompt: "Cells.", maxAttempts: 1, passages: [], questionBlocks: [{ questionType: "true_false", questionCount: 2, durationPerQuestion: 30, positiveMarks: 1, negativeMarks: 0 }] },
};

async function openPage({ page, context, baseURL }, path) {
  const server = createServer();
  server.state.templates = [template];
  server.state.answers["GET /marking-sets"] = () => ({ body: { data: [set] } });
  await server.open({ page, context, baseURL });
  await page.goto(path);
  return server;
}

test("closing a dialog gives the focus back to what opened it", async ({ page, context, baseURL }) => {
  await openPage({ page, context, baseURL }, CREATE);
  const dialog = page.getByRole("dialog");
  for (const name of ["Save as template", "Rename template Weekly", "Delete template Weekly"]) {
    const opener = page.getByRole("button", { name, exact: true });
    await opener.press("Enter");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }

  // A dialog inside a dialog: each gives the focus back to its own button.
  await openMore(page);
  const manage = page.getByRole("button", { name: "Manage my sets" });
  await manage.press("Enter");
  const remove = page.getByRole("button", { name: "Delete marking set Essay style" });
  await remove.press("Enter");
  const question = page.getByRole("dialog", { name: "Delete this marking set?" });
  await question.getByRole("button", { name: "Cancel" }).press("Enter");
  await expect(question).toHaveCount(0);
  await expect(remove).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(manage).toBeFocused();
});

test("a dialog opened from a menu gives the focus back to the button of the menu", async ({ page, context, baseURL }) => {
  await openPage({ page, context, baseURL }, "/instructor/assessments");
  const more = page.getByRole("button", { name: `More actions for ${saved.title}` });
  await more.press("Enter");
  await page.getByRole("menuitem", { name: /delete/i }).press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(more).toBeFocused();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

  test("the on-screen keyboard does not cover the buttons of a dialog", async ({ page, context, baseURL }) => {
    // The browser of the tests has no keyboard, so this reports the smaller visible area that a phone reports.
    await page.addInitScript(() => {
      const viewport = Object.assign(new EventTarget(), { scale: 1, offsetTop: 0, height: window.innerHeight });
      Object.defineProperty(window, "visualViewport", { value: viewport });
      window.setVisibleHeight = (height) => {
        viewport.height = height;
        viewport.dispatchEvent(new Event("resize"));
      };
    });
    await openPage({ page, context, baseURL }, CREATE);
    await page.getByRole("button", { name: "Save as template" }).tap();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Template name").tap();
    const save = dialog.getByRole("button", { name: "Save template" });
    const getBottom = async () => {
      const box = await save.boundingBox();
      return box.y + box.height;
    };
    const centered = await dialog.boundingBox();
    const VISIBLE = 331;
    expect(await getBottom()).toBeGreaterThan(VISIBLE);

    await page.evaluate((height) => window.setVisibleHeight(height), VISIBLE);
    await expect.poll(getBottom).toBeLessThanOrEqual(VISIBLE);
    expect((await dialog.boundingBox()).y).toBeGreaterThanOrEqual(0);
    await expect(dialog.getByLabel("Template name")).toBeInViewport({ ratio: 1 });

    await page.evaluate(() => window.setVisibleHeight(667));
    await expect.poll(() => dialog.boundingBox()).toEqual(centered);
  });
});
