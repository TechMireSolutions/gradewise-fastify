import { test, expect } from "@playwright/test";
import { instructor, mockApi } from "./mock-api.js";

const PAGE = "https://site.example/cells";
const VIDEO = "https://www.youtube.com/watch?v=aircAruvnKk";
const OLD = "https://old.example/book.pdf";
const assessment = {
  id: 5, title: "Cells", prompt: null, external_links: [PAGE, VIDEO, OLD], question_blocks: [], passages: [], enrolled_count: 0,
  can_edit: true, can_manage: true, created_at: "2027-01-01T00:00:00Z", updated_at: "2027-01-01T00:00:00Z",
};
const site = { id: 1, url: PAGE, status: "ready", kind: "web_page", name: "All about cells", progress: 100, minutes: null, can_read_again: true, message: null };
const video = { id: 2, url: VIDEO, status: "reading", kind: "recording", name: "Inside a cell", progress: 40, minutes: null, can_read_again: false, message: null };

test("the sources of an assessment refresh until they are read, and say what went wrong", async ({ page, context, baseURL }) => {
  let reads = 0;
  const again = [];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.endsWith("/assessments/5/sources")) {
      reads += 1;
      return [site, reads === 1 ? video : { ...video, status: "failed", can_read_again: true, message: "Only Gemini can listen to audio and watch videos." }];
    }
    if (url.endsWith("/read-again") && request.method() === "POST") {
      again.push(url);
      return null;
    }
    if (url.endsWith("/assessments/5")) return assessment;
  }, instructor);
  await page.goto("/instructor/assessments/5");

  const sources = page.getByRole("region", { name: "Sources" });
  await expect(sources.getByText("Reading 40%")).toBeVisible();
  await expect(sources.getByRole("listitem").filter({ hasText: OLD })).toContainText("save it once");
  await expect(sources.getByText("Only Gemini can listen")).toBeVisible({ timeout: 10_000 });
  await sources.getByRole("listitem").filter({ hasText: VIDEO }).getByRole("button", { name: "Read again" }).click();
  await expect.poll(() => again.length).toBe(1);
  expect(again[0]).toContain("/sources/2/read-again");
  await expect(sources.getByRole("link", { name: "Review text" })).toHaveAttribute("href", "/instructor/assessments/5/sources/1");
});

test("an instructor leaves a part out and brings another back", async ({ page, context, baseURL }) => {
  const parts = [
    { id: 0, page: null, text: "Cells are the smallest unit of life.", reason: null, is_used: true, is_chosen: false },
    { id: 1, page: null, text: "خلیہ زندگی کی اکائی ہے۔", reason: null, is_used: true, is_chosen: false },
    { id: 2, page: null, text: "Subscribe to our newsletter", reason: "advert", is_used: false, is_chosen: false },
  ];
  await mockApi({ page, context, baseURL }, (url, request) => {
    if (url.includes("/sources/1/choices")) {
      const { partIds, use } = request.postDataJSON();
      for (const id of partIds) Object.assign(parts[id], { is_used: use, is_chosen: !parts[id].is_chosen });
      return null;
    }
    if (url.includes("/sources/1/parts")) {
      const show = new URL(url).searchParams.get("show");
      const used = parts.filter((part) => part.is_used).length;
      return {
        source: site, page: 1, page_count: 1, unread_pages: [], is_doubtful: false,
        counts: { all: parts.length, used, left_out: parts.length - used },
        parts: parts.filter((part) => show === "all" || part.is_used === (show === "used")),
      };
    }
  }, instructor);
  await page.goto("/instructor/assessments/5/sources/1");

  await expect(page.getByRole("heading", { name: "All about cells" })).toBeVisible();
  await expect(page.getByText("Advertising")).toBeVisible();
  await page.getByRole("button", { name: "Leave out part 1" }).click();
  await expect(page.getByText("Left out by you")).toBeVisible();

  await page.getByRole("button", { name: "Left out (2)" }).click();
  const list = page.getByRole("list", { name: "Parts of the text" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Bring back part 3" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toBeFocused();
  await expect(page.getByRole("button", { name: "Used (2)" })).toBeVisible();
});
