---
name: gradewise-frontend
description: "Recipes for the Gradewise Next.js frontend: add a page, form or data call, and review UI consistency."
---

# Frontend recipes

Constraints are in `.claude/rules/frontend_rules.md`; business rules in `.claude/rules/domain_rules.md`. Read them if they are not already loaded.

## Add a page

1. Build the UI in `src/views/<Role>/`, wrapped in `MainLandmark`.
2. Add `src/app/(dashboard)/<role>/<page>/page.jsx`, copying a neighboring page's `ProtectedRoute requiredRole` and dynamic import.
3. Add the link in `components/layout/navLinks.js`. Public pages also go in `PUBLIC_PATHS` in `proxy.js`.

## Add a data call

Put the request in `features/<domain>/api.js` using `apiClient`, then call it with `useQuery` or `useMutation` from `@tanstack/react-query` and invalidate the affected keys. `hooks/useByokPolicy.js` is a small example.

## Add a form

Schema in `src/schemas/`, `useForm` with `zodResolver`, fields from `@/components/ui`, errors through `FormFieldError`.

## Review a screen for consistency

Search the changed files and fix:

| Find | Replace with |
|---|---|
| `text-left`, `text-right`, `ml-`, `mr-`, `pl-`, `pr-` | `text-start`, `text-end`, `ms-`, `me-`, `ps-`, `pe-` |
| `slate-`, `gray-`, `zinc-`, `neutral-`, `stone-` | semantic tokens |
| `indigo-`, `violet-`, `purple-`, `teal-`, `sky-`, `bg-gradient-` | `primary` or neutral tokens |
| bare `text-*-400` | `text-*-700 dark:text-*-400` |
| ad-hoc status `<span>` | `StatusBadge` |
| hand-made empty state | `EmptyState` |
| raw `<button>`, `<select>`, password `<input>` | `Button`, `Select`, `PasswordInput` |

Then check: light and dark, an RTL language, 375px width, keyboard only, and the loading and empty states.
