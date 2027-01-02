import test from "node:test";
import assert from "node:assert/strict";
import {
  page,
  pageInner,
  card,
  cardHeader,
  btn,
  input,
  inputPlain,
  inputError,
  label,
  select,
  textarea,
  nav,
  eyebrow,
  pageTitle,
  heroTitle,
  pageDesc,
  marginLine,
  iconBadge,
  shape,
  statusTone,
  chip,
  chipTone,
  fab,
} from "./ui.js";

test("Design System Layout & Surface Tokens", async (t) => {
  await t.test("defines core page shell tokens", () => {
    assert.ok(typeof page === "string" && page.includes("min-h-dvh"));
    assert.ok(typeof pageInner === "string" && pageInner.includes("max-w-7xl"));
  });

  await t.test("defines flat card tokens and nav bar", () => {
    assert.ok(typeof card === "string" && card.includes("rounded-xl") && card.includes("border"));
    assert.ok(typeof cardHeader === "string" && cardHeader.includes("rounded-t-xl"));
    assert.ok(typeof nav === "string" && nav.includes("sticky"));
  });
});

test("Design System Button Tokens", async (t) => {
  await t.test("contains all required button variants", () => {
    const requiredVariants = ["primary", "secondary", "google", "success", "danger"];
    for (const variant of requiredVariants) {
      assert.ok(typeof btn[variant] === "string", `Missing btn.${variant}`);
      assert.ok(btn[variant].length > 0, `Empty btn.${variant}`);
    }
  });

  await t.test("enforces WCAG 44x44px minimum tap target (min-h-11) on buttons", () => {
    for (const [name, classes] of Object.entries(btn)) {
      assert.ok(
        classes.includes("min-h-11"),
        `btn.${name} does not enforce min-h-11 tap target`
      );
    }
  });

  await t.test("enforces focus-visible ring styles on all buttons for keyboard accessibility", () => {
    for (const [name, classes] of Object.entries(btn)) {
      assert.ok(
        classes.includes("focus-visible:ring-2"),
        `btn.${name} does not have focus-visible styling`
      );
      // High contrast mode removes the ring. outline-none would leave no focus mark there.
      assert.ok(
        classes.includes("focus-visible:outline-hidden"),
        `btn.${name} has no focus mark in high contrast mode`
      );
    }
  });
});

test("Design System Form Tokens", async (t) => {
  await t.test("defines input with left-icon padding and inputPlain without", () => {
    assert.ok(input.includes("ps-11"), "input should include logical ps-11 icon padding (mirrors in RTL)");
    assert.ok(inputPlain.includes("px-4 py-3"), "inputPlain should have standard padding");
  });

  await t.test("enforces >=44px height and iOS zoom-safe 16px mobile font size on all form fields", () => {
    for (const [name, token] of Object.entries({ input, inputPlain, select, textarea })) {
      assert.ok(token.includes("min-h-11"), `${name} should enforce min-h-11 touch target`);
      assert.ok(token.includes("text-base"), `${name} should use text-base (16px) on mobile to prevent iOS zoom`);
      assert.ok(token.includes("sm:text-sm"), `${name} should scale to sm:text-sm on larger screens`);
    }
  });

  await t.test("defines input error state with red border styling", () => {
    assert.ok(inputError.includes("border-red-500"));
    assert.ok(typeof label === "string" && label.includes("font-medium"));
  });
});

test("Modern Web Typography & Legibility", async (t) => {
  await t.test("applies text-balance to headings per modern web guidance", () => {
    assert.ok(pageTitle.includes("text-balance"), "pageTitle must include text-balance");
    assert.ok(heroTitle.includes("text-balance"), "heroTitle must include text-balance");
  });

  await t.test("applies text-pretty to body copy and descriptions", () => {
    assert.ok(pageDesc.includes("text-pretty"), "pageDesc must include text-pretty");
  });

  await t.test("draws the answer sheet margin on the start side", () => {
    assert.ok(marginLine.includes("border-s-2"), "marginLine must mirror in RTL");
    assert.ok(!eyebrow.includes("uppercase"));
  });
});

test("Design System Badges and Surfaces", async (t) => {
  await t.test("defines a quiet icon badge", () => {
    assert.ok(iconBadge.includes("rounded-lg"));
  });
});

test("Concentric Shape Hierarchy (3-Tier Radius Standard)", async (t) => {
  await t.test("enforces Tier 1 container/card/modal 12px radius (rounded-xl)", () => {
    assert.strictEqual(shape.container, "rounded-xl");
    assert.strictEqual(shape.card, "rounded-xl");
    assert.strictEqual(shape.modal, "rounded-xl");
  });

  await t.test("enforces Tier 2 control/button/input/panel/chip 8px radius (rounded-lg)", () => {
    assert.strictEqual(shape.control, "rounded-lg");
    assert.strictEqual(shape.button, "rounded-lg");
    assert.strictEqual(shape.input, "rounded-lg");
    assert.strictEqual(shape.panel, "rounded-lg");
    assert.strictEqual(shape.chip, "rounded-lg");
  });

  await t.test("enforces Tier 3 badge/pill 6px radius (rounded-md) and avatar circle (rounded-full)", () => {
    assert.strictEqual(shape.badge, "rounded-md");
    assert.strictEqual(shape.pill, "rounded-md");
    assert.strictEqual(shape.avatar, "rounded-full");
  });
});

test("Centralized Status Tone Tokens & WCAG Contrast", async (t) => {
  const tones = ["success", "warning", "danger", "info", "neutral"];

  await t.test("defines all standard status tones", () => {
    for (const tone of tones) {
      assert.ok(typeof statusTone[tone] === "string" && statusTone[tone].length > 0, `Missing statusTone.${tone}`);
    }
  });

  await t.test("enforces dual-theme dark: contrast classes on colored tones", () => {
    const coloredTones = ["success", "warning", "danger"];
    for (const tone of coloredTones) {
      assert.ok(
        statusTone[tone].includes("dark:"),
        `statusTone.${tone} is missing dark theme contrast class`
      );
      assert.ok(
        statusTone[tone].includes("border-"),
        `statusTone.${tone} is missing semantic border class`
      );
    }
  });
});

test("Flat Surfaces", async (t) => {
  await t.test("uses no gradients, colored shadows or blur", () => {
    for (const token of [page, card, cardHeader, nav, iconBadge, fab, ...Object.values(btn)]) {
      assert.doesNotMatch(token, /gradient|backdrop-blur|shadow-[a-z]+-\d/);
    }
  });
});

test("Centralized Action Chip & Tone Tokens", async (t) => {
  await t.test("enforces rounded-lg on chip primitive for Tier 2 shape compliance", () => {
    assert.ok(chip.includes("rounded-lg"), "chip primitive must declare rounded-lg");
    assert.ok(chip.includes("min-h-11"), "chip primitive must declare min-h-11 (44px touch target)");
  });

  await t.test("enforces dual-theme WCAG AA contrast on the danger chip", () => {
    assert.ok(
      chipTone.danger.includes("dark:text-red-300"),
      "chipTone.danger is missing dark:text-red-300"
    );
  });
});

test("Floating Action Button (fab) clears mobile bottom nav", () => {
  assert.ok(
    fab.includes("safe-area-inset-bottom"),
    "fab must account for safe-area-inset-bottom above MobileBottomNav"
  );
  assert.ok(
    fab.includes("lg:bottom-8"),
    "fab should restore lg:bottom-8 on desktop viewports"
  );
});
