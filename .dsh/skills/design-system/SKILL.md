---
name: design-system
description: "Design token architecture (primitive, semantic, component), component specs and token-based slides. Not for the Gradewise app UI."
argument-hint: "[component or token]"
license: MIT
metadata:
  author: claudekit
  version: "2.0.0"
---

# Design system

**Not for `grade-wise-ai-frontend-next/`**: its tokens live in `globals.css` and `lib/ui.js`, see `.claude/rules/frontend_rules.md`.

Three layers: primitive (raw values), semantic (purpose), component. Each refers only to the layer above it, and components never use raw hex values.

| Topic | File in `references/` |
|---|---|
| Architecture | `token-architecture.md` |
| Each layer | `primitive-tokens.md`, `semantic-tokens.md`, `component-tokens.md` |
| Component specs and states | `component-specs.md`, `states-and-variants.md` |
| Tailwind | `tailwind-integration.md` |
| Token-based slides | `slide-system.md` |

```bash
node scripts/generate-tokens.cjs --config tokens.json -o tokens.css   # start from templates/design-tokens-starter.json
node scripts/validate-tokens.cjs --dir src/
```
