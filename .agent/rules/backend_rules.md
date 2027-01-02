---
description: "Gradewise backend: Fastify routes, services, Drizzle, auth, AI calls, queues and tests."
paths:
  - "grade-wise-ai-backend-fastify/**"
globs: "grade-wise-ai-backend-fastify/**"
alwaysApply: false
trigger: glob
---

# Backend rules

## Structure

- `src/modules/<domain>/`: `index.ts` (routes only), `<domain>.schema.ts` (Zod), `<domain>.service.ts` (logic, or a facade re-exporting `<domain>-*.service.ts`).
- Routes never contain business logic or SQL. Services never touch `request`/`reply`. Services over ~300 lines are split behind the facade so route imports stay unchanged.
- Shared code: `utils/`, `ai/`, `queue/`, `constants/`, `config/env.ts`, `schemas/common.ts`, `modules/analytics/shared.ts`.
- One source for each fact: roles come from the enum in `db/schema.ts`, question types from `modules/assessments/question-types/`, block defaults from `constants/question-blocks.ts`, languages from `constants/languages.ts`, AI models from `ai/constants.ts`, the version from `package.json`. Accounts are created and read through `modules/auth/user-accounts.ts`, settings written with `saveConfigs()`, which also logs the change. User management lives only under `/api/admin/users`.
- Read fields of AI-written questions through `assessments/raw-question.ts`, and the text of a caught error with `errorMessage()`. `noUnusedLocals` is on: delete dead code, and export only what another file uses.
- Plugin order in `app.ts`: helmet, cors, cookie, rate-limit, jwt.

## TypeScript

- Local imports end in `.js` (NodeNext). `strict` and `noUncheckedIndexedAccess` are on: no `any`, guard indexed access.
- No `console.log` in production code; `console.error` for failures.

## Routes

- Protect with a guard from `hooks/guards.ts` (`preHandler: requireInstructor()`), which also lets in every higher role, and validate with a Zod `schema`. `src/route-access.test.ts` lists every public and student route; update it deliberately when adding one.
- Reply `{ success, message?, data? }`. Services throw `AppError` subclasses; `hooks/error-handler.ts` turns every error into the response, so routes need no `try/catch`.
- Check ownership as well as role: `assessments-common.ts` for assessments, `institute-access.ts` for institutes, and filter instructor analytics by `instructorId`.
- Paths are kebab-case plural nouns.

## Auth

- Open every session with `issueSession()` (`utils/session.ts`), which gives the token and its cookie the same length. The token carries a credential fingerprint, so a password change ends other sessions. `clearAuthCookie()` on logout also clears that account's remember cookie.
- Email verification and reset tokens are stored only as hashes (`generateOneTimeToken`, `hashOneTimeToken`).
- Imported students start unverified: with no password (invited by email) or with `temporaryPasswordExpires` set (password handed out). `isAwaitingFirstSignIn` in `user-accounts.ts` is the one definition. A temporary password never opens a session: `loginService` returns a one-time `resetId` for choosing a new one. Only its hash is stored; never log it.
- `perAccountLimit()` limits sign-in tries per account beside the wider per-IP limit, because a class shares one address. Both take their numbers from `getProtection()`.
- One-click sign-in needs the httpOnly `gradewise_remember_<userId>` cookie (`utils/remember-token.ts`). Knowing an email or id is never enough.
- `users.email` can be null (students without email). Show people by `signInName` (`signInNameColumn` in lists, `getSignInName()` for one account), and never use an email address as the key of an account.
- Google sign-in: the client sends `{ idToken }`; verify with `verifyGoogleIdToken()` and `getGoogleProjectId()`. Google ids (`users.uid`) differ in every Firebase project, so changing the project clears them, and `googleAuthService` links each account again by its verified email.
- `authenticate` and every way of signing in refuse stopped accounts (`assertNotStopped`, code `ACCOUNT_STOPPED`), and only after the password was right. Call it in any new way of signing in.
- The super admin is seeded from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` by `npm run db:seed`, only when none exists.
- Passwords: `PasswordSchema` in `schemas/common.ts` (8+ characters, upper and lower case, a number, a symbol). Keep it matching the frontend `schemas/fields.js`.
- Never set `trustProxy: true`; only `TRUSTED_PROXIES` (default loopback) may report client IPs.
- CORS uses the `FRONTEND_URL` allowlist. Production fails closed without a reCAPTCHA secret key; never set `SKIP_CAPTCHA=true` there.

## Settings

- What the super admin changes in the dashboard is listed once, in `config/site-settings.ts` (`NUMBER_GROUPS`: limits and times, sign-in protection, exams; then name and contact, reCAPTCHA, Google sign-in), and read through it: `getLimits()`, `getProtection()`, `getExamSettings()`, `getSiteName()`, `getRecaptchaSecret()`, `getGoogleProjectId()`. A saved value in `system_configs` wins over the environment, then comes the default. Never read those variables or repeat those numbers elsewhere. Keys count only as a complete group. A new number needs its line in `NUMBER_GROUPS` and in the frontend `numberCards.js`. The time and marks of a question type are added to both by its definition.
- Keys that could lock people out are saved only after they have worked once. `npm run settings:reset -- <group>` on the server is the way back.
- `GET /api/public-settings` is open to everyone: never add a secret. `isAiSetting` is the allowlist of what admins read and change through the general `/api/config` routes.
- Secrets that protect the database, addresses and safety switches (`SKIP_CAPTCHA`, `TRUSTED_PROXIES`, `FRONTEND_URL`) stay in the environment.

## Database

- After changing `src/db/schema.ts`, run `npm run db:generate` and commit the SQL and `drizzle/meta/`. Never hand-write migrations or patch the schema any other way. `db:push` is for local experiments only; production uses `db:migrate`.
- Multi-table writes use `db.transaction()`. Changes to accounts, AI keys and institutes call `logActivity(trx, …)` in the same transaction.
- `numeric` columns come back as strings: wrap in `Number()` before math.
- Combine dashboard counts and averages with conditional aggregation (`count(case when … then 1 end)`) instead of sequential queries.
- No pgvector, embeddings or file storage. Source links live in `assessments.external_links`, and what was read from them in `assessment_sources`. Its `content` can be a whole book: select only the columns you need (`loadSourceDetails`).

## AI

- Call `generateContent()` and friends from `src/ai/`; never instantiate a provider in a service. `callWithRotation()` handles failover and cooldowns.
- Use `maxOutputTokens`, and pass an `abortSignal` using the limits in `ai/timeouts.ts`.
- Student-written text is untrusted: rules go in `system`, answers only as JSON data.
- Providers: `gemini`, `groq`, `openai`, `claude`, `mistral`, `deepseek`. Purposes: `text`, `pdf` (looking at pictures of pages; falls back to text keys of providers that can see), `grading`. Instructors, students and institutes may supply their own keys (`modules/config/byok.service.ts`); `modules/config/assessment-ai-key.ts` decides whose key an exam uses. Keys and models live in `system_configs` under `<PURPOSE>_<PROVIDER>_KEYS` / `_MODEL`, encrypted with `encryptSecret()`, cached for 60 seconds by `config/config-cache.ts`; `saveConfigs()` clears the cache. Never log or return keys.
- Emails are sent only through `utils/email.ts`, which logs why one failed, without the address or the link. `getEmailStatus()` reports whether the mail account accepts the login, for `/api/health` and the System page. Replies to people stay neutral, so nobody learns who has an account. The account comes from `getMailAccount()` (`config/mail-account.ts`): the one the super admin saved in the dashboard, else `EMAIL_USER` and `EMAIL_PASS`. It is saved only when Gmail accepts it.
- Invitation emails go through `queue/invitations.ts` (ids only, one a second, `invitationsPerDay` of the settings), so they cannot use up the mail account that password resets need.
- Exams that open soon are written by `queue/exam-preparation.ts`, in its own queue so that students who press Start never wait behind it.
- Sources are read by `queue/source-reading.ts`: one queue for files and pages, one for recordings (one at a time, because they take minutes and fill the disk). A sweep every five minutes finds what was forgotten. Without Redis or `USE_ASYNC_JOBS`, the API reads them itself.
- Downloads from links go through `utils/safe-url.ts`, which checks every address and redirect: `safeFetchFile` for files in memory, `safeDownload` for large ones on disk.
- Long AI work goes through BullMQ when `USE_ASYNC_JOBS=true`, with a synchronous fallback when Redis is unavailable.

## Tests

- Vitest, `*.test.ts` beside the source. Keep algorithms (grading, matching, timing) free of database access so they can be unit tested.
- PDF fonts in `src/assets/fonts/` are copied to `dist/` by the build; rebuild if they are missing.
- Do not reintroduce `sharp`, `@fastify/static` or Express patterns.
