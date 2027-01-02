import { test, expect } from "@playwright/test";
import { openMore } from "./assessment-form.js";
import { instructor, mockApi, student } from "./mock-api.js";

const DESCRIPTION = "Gives at least one real example";
const criteria = [{ key: "facts", weight: 60 }, { name: "Use of examples", weight: 40, description: DESCRIPTION }];
const essay = { id: 1, name: "Essay style", questionType: "short_answer", positiveMarks: "2.00", negativeMarks: "0.00", marking: { criteria } };
const pairs = { id: 2, name: "Pairs", questionType: "matching", positiveMarks: "3.00", negativeMarks: "0.00", marking: { perPair: true } };
const ownChoice = { id: 3, name: "My own way", questionType: "short_answer", positiveMarks: "5.00", negativeMarks: "0.00", marking: { criteria } };
const institute = {
  id: 7, name: "City School", code: "CITY", role: "teacher", canManage: false, isOwner: false, canCreateAssessments: true, endsAtClose: true, aiKey: null,
  settings: { teachersCanChangeMarking: false },
};
const row = (id, question_type, marking, marking_set_id = null) => ({
  id, question_type, question_count: 2, duration_per_question: 60, positive_marks: "4.00", negative_marks: "0.00", marking, marking_set_id,
});

/** Opens a page where `mine` and `ofInstitute` are the saved sets. Returns what was sent. */
async function open({ page, context, baseURL }, path, { mine = [], ofInstitute = [], isFixed = false, place = institute, assessment } = {}) {
  const sent = [];
  const sets = { mine: [...mine], ofInstitute: [...ofInstitute] };
  await mockApi({ page, context, baseURL }, (url, request) => {
    const isChange = request.method() !== "GET";
    if (isChange) sent.push({ method: request.method(), path: new URL(url).pathname.replace(/^.*\/api/, ""), body: request.postDataJSON() });
    if (url.includes("/marking-sets")) {
      const list = url.includes("/institutes/") ? sets.ofInstitute : sets.mine;
      if (!isChange) return url.includes("/institutes/") ? { sets: list, isFixed } : { body: { data: list } };
      const saved = { id: 50 + sent.length, ...request.postDataJSON() };
      if (request.method() === "POST") list.push(saved);
      return saved;
    }
    if (url.endsWith("/institutes")) return { body: { data: [place] } };
    if (url.endsWith("/institutes/7")) return place;
    if (/\/assessments(\/5)?$/.test(url)) return assessment ?? { id: 5, title: "Biology" };
  }, instructor);
  await page.goto(path);
  return sent;
}
const marking = (page, number) => page.getByRole("group", { name: `Marking for block ${number}` });

test("a teacher saves the marking of a block as a set and uses it in another block", async ({ page, context, baseURL }) => {
  const sent = await open({ page, context, baseURL }, "/instructor/assessments/create");
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells");
  await page.locator("#questionType-0").selectOption("short_answer");
  const first = marking(page, 1);
  await openMore(page, 1);
  await page.locator("#positiveMarks-0").fill("3");
  await first.getByRole("button", { name: "Add a description to criterion 1" }).click();
  await first.getByLabel("What earns the marks of criterion 1").fill("Names both gases");
  await first.getByRole("button", { name: "Save as set" }).click();
  await page.getByLabel("Marking set name").fill("Gases");
  await page.getByRole("button", { name: "Save set" }).click();
  await expect(first.getByLabel("Marking set", { exact: true }).locator("option:checked")).toHaveText("Gases");

  await page.getByRole("button", { name: "Short Answer", exact: true }).click();
  await openMore(page, 2);
  const second = marking(page, 2);
  await second.getByLabel("Marking set", { exact: true }).selectOption({ label: "Gases" });
  await expect(page.locator("#positiveMarks-1")).toHaveValue("3");
  await expect(second.getByLabel("What earns the marks of criterion 1")).toHaveValue("Names both gases");
  // Other marking is no longer the set's.
  await page.locator("#positiveMarks-0").fill("4");
  await expect(first.getByLabel("Marking set", { exact: true })).toHaveValue("");

  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => sent.filter(({ path }) => path === "/assessments").length).toBe(1);
  const [own, fromSet] = sent.find(({ path }) => path === "/assessments").body.questionBlocks;
  expect(own.markingSetId).toBeNull();
  expect(fromSet.markingSetId).toBeGreaterThan(50);
  expect(fromSet.marking.criteria[0]).toEqual({ key: "facts", weight: 50, description: "Names both gases" });
});

test("where the institute decides, a teacher can only pick its sets", async ({ page, context, baseURL }) => {
  const second = { ...essay, id: 9, name: "Definitions", positiveMarks: "1.00" };
  const sent = await open({ page, context, baseURL }, "/instructor/assessments/create?institute=7", {
    mine: [ownChoice], ofInstitute: [second, essay, pairs], isFixed: true,
  });
  await page.locator("#title").fill("Biology");
  await page.locator("#prompt").fill("Cells");
  const block = marking(page, 1);
  await expect(page.locator("#positiveMarks-0")).toBeVisible();

  // The only set of a type is chosen at once.
  await openMore(page, 1);
  await page.locator("#questionType-0").selectOption("matching");
  await expect(block.getByText("3 marks for each question, no penalty")).toBeVisible();
  await expect(page.locator("#positiveMarks-0")).toHaveCount(0);

  await page.locator("#questionType-0").selectOption("short_answer");
  const list = block.getByLabel("Marking set", { exact: true });
  await expect(list.locator("option")).toHaveText(["Choose a set", "Definitions", "Essay style"]);
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect(list).toBeFocused();
  await page.getByRole("button", { name: "1 issue to fix" }).click();
  await page.locator("#form-errors").getByRole("button", { name: /^Block 1 · Marking set/ }).click();
  await expect(list).toBeFocused();
  expect(sent.filter(({ path }) => path === "/assessments")).toHaveLength(0);

  await list.selectOption({ label: "Essay style" });
  await expect(block.getByText(DESCRIPTION)).toBeVisible();
  await page.getByRole("button", { name: "Create Assessment" }).click();
  await expect.poll(() => sent.filter(({ path }) => path === "/assessments").length).toBe(1);
  expect(sent.at(-1).body.questionBlocks[0]).toMatchObject({ positiveMarks: 2, markingSetId: 1, marking: { criteria } });
});

test("older blocks keep their rules, and an edited set is offered", async ({ page, context, baseURL }) => {
  const assessment = {
    id: 5, title: "Physics midterm", prompt: "Cover chapters one to three.", language: "en", max_attempts: 1, external_links: [],
    institute_id: 7, institute_name: "City School", question_blocks: [row(1, "short_answer", null), row(2, "matching", { perPair: true }, 2)],
  };
  const sent = await open({ page, context, baseURL }, "/instructor/assessments/5/edit", { ofInstitute: [essay, pairs], isFixed: true, assessment });
  // A closed block tells that there is something to look at.
  await expect(page.getByText("Its marking set has changed")).toBeVisible();
  await openMore(page, 1);
  await openMore(page, 2);
  await expect(marking(page, 1).getByText("Older rules, kept until")).toBeVisible();
  await marking(page, 2).getByRole("button", { name: "Update block" }).click();
  await expect(marking(page, 2).getByText("3 marks for each question")).toBeVisible();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].body.questionBlocks[0]).toMatchObject({ id: 1, positiveMarks: 4, marking: null, markingSetId: null });
  expect(sent[0].body.questionBlocks[1]).toMatchObject({ id: 2, positiveMarks: 3, markingSetId: 2 });
});

test("an institute's admin makes and requires sets, and teachers read them", async ({ page, context, baseURL }) => {
  const managed = { ...institute, role: "admin", canManage: true, aiKey: { hasGeminiApiKey: true }, settings: { teachersCanChangeMarking: true } };
  const sent = await open({ page, context, baseURL }, "/instructor/institutes/7?tab=marking", { place: managed, ofInstitute: [essay] });
  await expect(page.getByRole("listitem").filter({ hasText: "Essay style" })).toContainText(DESCRIPTION);
  await page.getByRole("button", { name: "New marking set" }).click();
  const dialog = page.getByRole("dialog", { name: "New marking set" });
  await dialog.getByRole("button", { name: "Save set" }).click();
  await expect(dialog.getByText("Give the set a name.")).toBeVisible();
  await dialog.getByLabel("Name", { exact: true }).fill("One word");
  await dialog.getByLabel("Question type").selectOption("fill_in_the_blank");
  await dialog.getByLabel("Accepted answers").selectOption("no");
  await dialog.getByRole("button", { name: "Save set" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "One word" })).toContainText("Only the exact word counts");
  expect(sent[0]).toMatchObject({ method: "POST", path: "/institutes/7/marking-sets", body: { questionType: "fill_in_the_blank", marking: { acceptsSameMeaning: false } } });

  await page.getByRole("radio", { name: "No, they must use the institute's sets" }).click();
  await expect.poll(() => sent.at(-1)).toMatchObject({ method: "PUT", path: "/institutes/7", body: { teachersCanChangeMarking: false } });
});

test("a teacher of the institute cannot change its sets", async ({ page, context, baseURL }) => {
  await open({ page, context, baseURL }, "/instructor/institutes/7?tab=marking", { ofInstitute: [essay] });
  await expect(page.getByText("Essay style")).toBeVisible();
  await expect(page.getByRole("button", { name: /marking set/i })).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(0);
});

test("a student sees what earns the marks before and during the exam", async ({ page, context, baseURL }) => {
  const rule = { questionType: "short_answer", questionCount: 1, positiveMarks: "2.00", negativeMarks: "0.00", marking: { criteria } };
  await mockApi({ page, context, baseURL }, (url) => {
    if (url.endsWith("/student-analytics/assessments")) {
      return [{ id: 5, title: "Physics", maxAttempts: 1, attemptsUsed: 0, isLocked: false, status: null, questionCount: 1, durationSeconds: 600, markingRules: [rule] }];
    }
    if (url.endsWith("/start")) {
      return {
        attemptId: 77, status: "pending", language: "en", durationSeconds: 600, remainingSeconds: 600,
        questions: [{ id: 1, questionOrder: 1, questionText: "Why?", options: null, durationPerQuestion: 300, ...rule }],
      };
    }
  }, student);
  await page.goto("/student/assessments/5/take");
  await expect(page.getByRole("region", { name: "How you will be marked" })).toContainText(DESCRIPTION);
  await page.getByRole("button", { name: /start assessment/i }).click();
  await expect(page.getByText("Your answer is marked on:")).toBeVisible();
  await expect(page.getByText(DESCRIPTION)).toBeVisible();
});
