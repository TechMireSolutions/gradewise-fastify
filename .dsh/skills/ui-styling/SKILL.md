---
name: ui-styling
description: "Generic shadcn/ui, Tailwind and canvas poster references for work outside the Gradewise app."
argument-hint: "[component or layout]"
license: MIT
metadata:
  author: claudekit
  version: "2.0.0"
---

# UI styling references

**Not for `grade-wise-ai-frontend-next/`**: that app uses its own primitives and tokens, see `.claude/rules/frontend_rules.md`. Do not add shadcn/ui, `@apply` or custom CSS classes there.

For other projects, open only the reference you need:

| Topic | File |
|---|---|
| shadcn/ui components | `references/shadcn-components.md` |
| Theming and dark mode | `references/shadcn-theming.md` |
| Accessibility patterns | `references/shadcn-accessibility.md` |
| Tailwind utilities | `references/tailwind-utilities.md` |
| Responsive design | `references/tailwind-responsive.md` |
| Tailwind customization | `references/tailwind-customization.md` |
| Posters and canvas art (fonts in `canvas-fonts/`) | `references/canvas-design-system.md` |

Scripts: `python scripts/shadcn_add.py button card` adds components; `python scripts/tailwind_config_gen.py --colors brand:blue` generates a Tailwind config.
