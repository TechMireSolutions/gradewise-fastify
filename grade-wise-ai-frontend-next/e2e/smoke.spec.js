import { test, expect } from "@playwright/test";

test("home page loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Gradewise AI/i);
});

test("login page loads", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/Sign in to your Gradewise AI account/i)).toBeVisible();
});

test("signup page loads", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: /Create Student Account/i })).toBeVisible();
  await expect(page.locator('input[id="name"]')).toBeVisible();
});

test("forgot password page loads", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: /Forgot Password/i })).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
});

test("verify email page offers a new link", async ({ page }) => {
  await page.goto("/verify-email");
  await expect(page.getByRole("button", { name: /Send a new link/i })).toBeVisible();
});

test("unauthenticated access to protected route redirects to login", async ({ page }) => {
  await page.goto("/instructor/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(/Sign in to your Gradewise AI account/i)).toBeVisible();
});

test("theme toggle switches theme mode", async ({ page }) => {
  await page.goto("/");
  const toggleBtn = page.getByRole("button", { name: /Switch to (light|dark) mode/i }).first();
  await expect(toggleBtn).toBeVisible();
  const html = page.locator("html");
  const hadDark = (await html.getAttribute("class"))?.includes("dark") ?? false;
  await toggleBtn.click();
  const hasDarkNow = (await html.getAttribute("class"))?.includes("dark") ?? false;
  expect(hasDarkNow).toBe(!hadDark);
});

test("404 not found page loads with home link", async ({ page }) => {
  await page.goto("/_not-found");
  await expect(page.getByText(/404/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Back to home/i })).toBeVisible();
});

test("unauthenticated student exam access redirects to login", async ({ page }) => {
  await page.goto("/student/assessments/999/take");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(/Sign in to your Gradewise AI account/i)).toBeVisible();
});

test("desktop 1024px shows nav labels, single main landmark, and no overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await expect(page.locator("main#main-content")).toHaveCount(1);
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Login" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Sign Up" })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);
});

test("mobile 375px drawer opens, closes on Escape, and has no overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator("main#main-content")).toHaveCount(1);
  const menuBtn = page.getByRole("button", { name: /Open navigation menu/i });
  await expect(menuBtn).toBeVisible();
  await menuBtn.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Login" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);
});

test("login page has single main landmark and no horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/login");
  await expect(page.locator("main#main-content")).toHaveCount(1);
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);
});

test("mobile text boxes on login and signup prevent iOS zoom and meet 44px height", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });

  for (const route of ["/login", "/signup"]) {
    await page.goto(route);
    await expect(page.locator("input").first()).toBeVisible();
    const metrics = await page.evaluate(() => {
      const inputs = [...document.querySelectorAll("input")].filter((el) => {
        const type = (el.getAttribute("type") || "text").toLowerCase();
        return !["hidden", "checkbox", "radio"].includes(type) && el.offsetParent !== null;
      });
      return inputs.map((el) => {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          id: el.id,
          type: el.getAttribute("type"),
          fontSize: parseFloat(style.fontSize),
          height: rect.height,
          autocapitalize: el.getAttribute("autocapitalize"),
        };
      });
    });

    expect(metrics.length).toBeGreaterThan(0);
    for (const m of metrics) {
      expect(m.fontSize, `${route} #${m.id} font-size`).toBeGreaterThanOrEqual(16);
      expect(m.height, `${route} #${m.id} height`).toBeGreaterThanOrEqual(44);
      if (m.type === "email") {
        expect(m.autocapitalize, `${route} #${m.id} autocapitalize`).toBe("none");
      }
    }
  }
});

test("home page primary CTA is above the fold on 375x667 mobile with no overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  const cta = page.locator("main").getByRole("link", { name: /Sign In/i });
  await expect(cta).toBeVisible();
  const box = await cta.boundingBox();
  expect(box).not.toBeNull();
  expect(box.y + box.height).toBeLessThanOrEqual(667);
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);
});

test("public routes have single main landmark and no horizontal overflow at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const route of ["/terms", "/privacy", "/signup", "/forgot-password", "/verify-email", "/this-route-does-not-exist"]) {
    await page.goto(route);
    await expect(page.locator("main#main-content"), `${route} main landmark`).toHaveCount(1);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow, `${route} horizontal overflow`).toBe(false);
  }
});

test("signup links to the Terms and the Privacy Policy", async ({ page }) => {
  await page.goto("/signup");
  const main = page.locator("main");
  await expect(main.getByRole("link", { name: "Privacy Policy" }).first()).toHaveAttribute("href", "/privacy");
  await main.getByRole("link", { name: "Terms of Service" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  await page.locator("main").getByRole("link", { name: "Privacy Policy", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  await expect(page).toHaveTitle("Privacy Policy | Gradewise AI");
  await expect(page.locator("main").getByRole("link", { name: "support@gradewiseai.com" }).first())
    .toHaveAttribute("href", "mailto:support@gradewiseai.com");
});

test("pages cannot be framed by other sites", async ({ request }) => {
  for (const path of ["/", "/login"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'self'");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
  }
});
