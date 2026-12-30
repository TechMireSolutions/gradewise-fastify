---
name: gradewise-modularization
description: "Split an oversized Gradewise view (over 200 lines) or backend service (over 300 lines) without changing behavior."
---

# Splitting large files

Behavior must not change. Run the app's checks before and after.

## Frontend view

```
src/views/<Role>/
  <Feature>.jsx              # layout only, under ~200 lines
  components/<Feature>*.jsx  # presentational pieces, props in and callbacks out
  hooks/use<Feature>.js      # queries, store access, form state, handlers
```

1. Move state, effects and handlers into the hook; return only what the view uses.
2. Extract each visual section into a component. Reuse `@/components/dashboard/shared` and existing assessment components first.
3. Give each modal its own state.

## Backend service

1. Group functions by operation into `<domain>-<operation>.service.ts`.
2. Put access checks in `<domain>-common.ts`, and algorithms in a file with no database access plus unit tests.
3. Leave `<domain>.service.ts` as a facade that re-exports everything, so route imports stay unchanged. `student-assessments.service.ts` is the model.
