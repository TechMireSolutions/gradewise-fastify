---
name: brand
description: "Brand voice, visual identity, messaging and brand asset checks. Use for branded or marketing content."
argument-hint: "[update|review|create] [args]"
metadata:
  author: claudekit
  version: "2.0.0"
---

# Brand

Gradewise has no brand guidelines file yet. To create one, copy `templates/brand-guidelines-starter.md` to `docs/brand-guidelines.md`; the scripts read it from there.

| Topic | File in `references/` |
|---|---|
| Voice and tone | `voice-framework.md` |
| Messaging | `messaging-framework.md` |
| Visual identity, colors, type | `visual-identity.md`, `color-palette-management.md`, `typography-specifications.md` |
| Logo usage | `logo-usage-rules.md` |
| Asset naming and approval | `asset-organization.md`, `approval-checklist.md` |
| Consistency audit | `consistency-checklist.md` |
| Changing the brand (`update`) | `update.md` |

| Script in `scripts/` (run with `node`) | Purpose |
|---|---|
| `inject-brand-context.cjs [--json]` | Print the brand context |
| `sync-brand-to-tokens.cjs` | Update design tokens from the guidelines |
| `validate-asset.cjs <file>` | Check an asset's name, size and format |
| `extract-colors.cjs --palette` | List the brand palette |
