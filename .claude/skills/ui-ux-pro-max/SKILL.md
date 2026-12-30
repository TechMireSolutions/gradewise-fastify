---
name: ui-ux-pro-max
description: "General UI/UX checklists for design reviews: layout, motion, navigation, charts and mobile. For Gradewise app code use gradewise-frontend."
---

# UI/UX checklists

For `grade-wise-ai-frontend-next/`, `.claude/rules/frontend_rules.md` wins over anything here. Do not introduce shadcn/ui or new palettes there.

Work through the categories in priority order. Open a file in `references/` only for a category you need in detail.

| Priority | Category | File | Key Checks (Must Have) | Anti-Patterns (Avoid) |
|---|---|---|------------------------|------------------------|
| 1 | Accessibility | `01-accessibility.md` | Contrast 4.5:1, Alt text, Keyboard nav, Aria-labels | Removing focus rings, Icon-only buttons without labels |
| 2 | Touch & Interaction | `02-touch-interaction.md` | Min size 44×44px, 8px+ spacing, Loading feedback | Reliance on hover only, Instant state changes (0ms) |
| 3 | Performance | `03-performance.md` | WebP/AVIF, Lazy loading, Reserve space (CLS &lt; 0.1) | Layout thrashing, Cumulative Layout Shift |
| 4 | Style Selection | `04-style-selection.md` | Match product type, Consistency, SVG icons (no emoji) | Mixing flat & skeuomorphic randomly, Emoji as icons |
| 5 | Layout & Responsive | `05-layout-responsive.md` | Mobile-first breakpoints, Viewport meta, No horizontal scroll | Horizontal scroll, Fixed px container widths, Disable zoom |
| 6 | Typography & Color | `06-typography-color.md` | Base 16px, Line-height 1.5, Semantic color tokens | Text &lt; 12px body, Gray-on-gray, Raw hex in components |
| 7 | Animation | `07-animation.md` | Duration 150–300ms, Motion conveys meaning, Spatial continuity | Decorative-only animation, Animating width/height, No reduced-motion |
| 8 | Forms & Feedback | `08-forms-feedback.md` | Visible labels, Error near field, Helper text, Progressive disclosure | Placeholder-only label, Errors only at top, Overwhelm upfront |
| 9 | Navigation Patterns | `09-navigation-patterns.md` | Predictable back, Bottom nav ≤5, Deep linking | Overloaded nav, Broken back behavior, No deep links |
| 10 | Charts & Data | `10-charts-data.md` | Legends, Tooltips, Accessible colors | Relying on color alone to convey meaning |

For iOS, Android, React Native or Flutter UI, also read `references/mobile-app-rules.md`.
