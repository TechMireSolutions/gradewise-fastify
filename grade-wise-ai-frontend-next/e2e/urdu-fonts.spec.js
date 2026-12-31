import { test, expect } from "@playwright/test";
import { getExamTranslation } from "../src/utils/translations.js";
import { mockApi } from "./mock-api.js";

/** The names of the fonts that the browser really draws an element with. */
async function drawnFonts(page, text) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  await page.getByText(text).first().evaluate((element) => element.setAttribute("data-drawn", ""));
  const { root } = await session.send("DOM.getDocument");
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector: "[data-drawn]" });
  const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
  await page.locator("[data-drawn]").evaluate((element) => element.removeAttribute("data-drawn"));
  return fonts.map((font) => (font.isCustomFont ? font.familyName : `system font ${font.familyName}`)).join(", ");
}

for (const { language, question, choice, font } of [
  { language: "ur", question: "پاکستان کا بڑا شہر", choice: "کراچی", font: /Nastaliq/ },
  { language: "ar", question: "ما هي العاصمة", choice: "القاهرة", font: /Amiri/ },
]) {
  test(`an exam is drawn in the fonts of the app, not of the computer (${language})`, async ({ page, context, baseURL }) => {
    await mockApi({ page, context, baseURL }, (url) => {
      if (!url.endsWith("/start")) return undefined;
      return {
        attemptId: 77, status: "pending", language, durationSeconds: 300, remainingSeconds: 300,
        questions: [{ id: 1, questionOrder: 1, questionType: "multiple_choice", questionText: question, options: [choice, "2"], durationPerQuestion: 300 }],
      };
    });
    await page.goto("/student/assessments/5/take");
    await page.locator("#exam-language").selectOption(language);
    const start = getExamTranslation(language, "start");
    await expect.poll(() => drawnFonts(page, start)).not.toContain("system font");
    await page.getByRole("button", { name: start }).click();

    for (const text of [question, choice]) {
      await expect.poll(() => drawnFonts(page, text)).toMatch(font);
      expect(await drawnFonts(page, text)).not.toContain("system font");
    }
  });
}
