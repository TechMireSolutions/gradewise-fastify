import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const assessment = {
  id: 5, title: "Biology midterm", prompt: "Cover cells.", language: "ur", max_attempts: 1, external_links: [],
  question_blocks: [{ id: 1, question_type: "multiple_choice", question_count: 2, num_options: 4 }],
};
const pageCoverage = { pagesAvailable: 20, pagesUsed: 2, questionsRequested: 2, onePagePerQuestion: true };

test("the AI Prompt tab starts in the exam's language and recovers from an error", async ({ page, context, baseURL }) => {
  let isDown = true;
  const languages = [];
  await mockApi({ page, context, baseURL }, (url) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("/assessments/5")) return assessment;
    if (!pathname.endsWith("/ai-prompt")) return undefined;
    const language = searchParams.get("language");
    languages.push(language);
    if (isDown) return { refusal: "The PDF could not be read right now.", status: 503 };
    return { language, languageLabel: language, unifiedPrompt: `RULES FOR ${language}`, estimate: { calls: 2, tokens: 5200 }, pageCoverage, failedLinks: [] };
  }, instructor);
  await page.goto("/instructor/assessments/5/preview");

  await expect(page.getByRole("alert").filter({ hasText: "Could not load the AI prompt" })).toContainText("could not be read right now");
  await expect(page.getByRole("button", { name: "Copy Full Prompt" })).toBeDisabled();

  isDown = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByLabel("AI prompt", { exact: true })).toHaveText("RULES FOR ur");
  await expect(page.getByText("About 5,200 tokens in 2 AI calls for each exam")).toBeVisible();
  await expect(page.getByText("Pages are picked at random")).toBeVisible();
  expect(new Set(languages)).toEqual(new Set(["ur"]));
});
