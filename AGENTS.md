# Gradewise AI

AI assessment platform: instructors build assessments, students take uniquely generated timed exams, AI grades and explains. Roles: `super_admin` > `admin` > `instructor` > `student`.

| App | Path | Stack |
|---|---|---|
| Backend (port 5005) | `grade-wise-ai-backend-fastify/` | Fastify 5, strict TypeScript 6 ESM, Drizzle, PostgreSQL, Redis, BullMQ, Vercel AI SDK 7, Vitest |
| Frontend (port 3000) | `grade-wise-ai-frontend-next/` | Next.js 16, React 19, Tailwind 4, Zustand 5, TanStack Query 5, Zod 4, Playwright |

Node >= 24. PM2 (`ecosystem.config.cjs`) runs the API, worker and frontend.

## Detailed rules

These load automatically when you work on matching files. If yours did not load, read the file before editing. Do not read them for unrelated work.

| Working on | File in `.claude/rules/` |
|---|---|
| Backend | `backend_rules.md` |
| Frontend, styling, accessibility | `frontend_rules.md` |
| Roles, exams, grading, languages, papers | `domain_rules.md` |
| Deployment, CI, PM2 | `deploy_rules.md` |

## Always

- Commit, push or open a pull request only when asked. Never commit `.env` files, keys or credentials.
- The session JWT lives only in the httpOnly `gradewise_token` cookie: never in a JSON response, `localStorage` or `sessionStorage`.
- Roles come from the database. Never special-case an email address.
- Never change `ENCRYPTION_KEY` once it is set: stored AI keys would become unreadable.
- Production is a shared server. Its port 5005 belongs to another app; Gradewise uses 8000 there.
- Reuse before writing: search for an existing helper or component, and extract on second use.
- Use current stable dependencies. Never run `npm audit fix --force`. `next` and `@next/eslint-plugin-next` must be the same exact version.
- No mock data, placeholders or unresolved TODOs in shipped features.

## Working economically

- Search before reading, and read only the part of a large file you need (`question-generation.ts` and `promptGenerator.js` are very long).
- Skip `package-lock.json`, `drizzle/meta/`, `dist/` and `.next/`. `MIGRATION.md` and the "Complete Application Documentation" file are history, not current behavior.
- While iterating, run only the affected test file. Run the full checks once at the end.

## Checks before calling work done

Run the ones for the app you changed, from its folder:

```bash
npm run typecheck && npm run build && npm test             # backend
npm run test:unit && npm run lint && npm run build         # frontend
npm run test:e2e                                           # frontend, for major UI changes
```

`npm run dev` starts either app; `npm run dev:worker` starts the backend worker, needed when `USE_ASYNC_JOBS=true`. Environment variables are documented in each app's `.env.example`.

## Editing these instructions

Edit `AGENTS.md`, `.claude/rules/` and `.claude/skills/` only, then run `npm run sync:agents` to update the `.agent`, `.cursor` and `.dsh` copies. Keep this file short: it is loaded into every session.
