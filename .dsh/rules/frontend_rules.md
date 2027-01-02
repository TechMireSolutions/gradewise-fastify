---
description: "Gradewise frontend: Next.js structure, state, forms, Tailwind tokens, accessibility and RTL."
paths:
  - "grade-wise-ai-frontend-next/**"
globs: "grade-wise-ai-frontend-next/**"
alwaysApply: false
trigger: glob
---

# Frontend rules

Next.js 16 differs from older versions. For framework APIs you are unsure of, check the matching guide in `node_modules/next/dist/docs/`.

## Structure

- `app/**/page.jsx`: thin shells that render a view inside `ProtectedRoute` (`components/auth/`). Route groups: `(auth)`, `(dashboard)`, `(exam)`.
- `views/<Role>/`: page UI. Keep the main view under ~200 lines: move UI to `components/`, data and handlers to a hook.
- `features/<domain>/`: `api.js` (via `lib/apiClient.js`) and `store.js` (Zustand). Never call axios from a view. Do not recreate root `src/store/` or `src/api/`.
- `config/` holds constants with one source: `roles.js`, `storageKeys.js`, `assessmentRules.js` (limits), `questionTypes/` (everything about each question type, without React). Do not repeat their values.
- `components/` is reusable UI, `schemas/` is Zod (shared fields in `fields.js`), and `hooks/`, `utils/` and `lib/` hold shared logic.
- `proxy.js` is the Next.js 16 middleware: it redirects visitors without a session cookie. Add public pages to its `PUBLIC_PATHS`.
- Normalize dynamic params: `const rawId = params?.id || params?.assessmentId; const id = Array.isArray(rawId) ? rawId[0] : rawId;`

## State and data

- New server data uses TanStack Query; Zustand is for auth, theme and UI state. The auth store persists `user` only.
- What the super admin can change comes from `usePublicSettings()` (`getLoadedSettings()` outside React, `getServerSettings()` on the server). Write the site name with `SiteName`, never as text. Forms that start from a setting wait for it (`ExamDefaults`).
- `apiClient` sends cookies (`withCredentials`), retries GETs and handles 401.
- Never access `window` or `localStorage` at module top level. Use `useHydrated()` before reading persisted state.
- When starting an exam returns `status: "generating"`, poll until `ready` (`features/student-assessment/store.js`).
- Show skeletons while `loading && !hasLoaded`; never flash `EmptyState` before the first load finishes.

## Reuse first

- `@/components/ui`: `Button` (use `size`, not padding classes: `cn` does not merge them), `SubmitButton`, `Input`, `IconField` (label, icon, input and error), `PasswordInput`, `Select`, `Textarea`, `Label`, `FormFieldError`, `SearchField`, `EmptyState`, `ErrorState` (failed load, with Try again), `Pagination`, `StatusBadge`, `Modal`, `NoticeModal` (renders `useModal`), `ActionMenu` (a ⋯ button with a menu), `DialogShell`, `DialogActions`, `FormDialog` (a dialog with a few fields and a Zod schema), `PageLoader`, `BusyNotice` and `TabList` with `TabPanel` (import these from their files). A dialog built on Radix directly also needs `hooks/useReturnFocus.js` and `hooks/useAreaAboveKeyboard.js`.
- `@/components/dashboard/shared`: `DashboardStatGrid` with `DashboardStatCard` (figures in one ruled strip), `DashboardSectionCard` (pass `bodyClassName=""` and use `divide-y` rows: no cards inside cards), skeletons.
- Roles: `ProtectedRoute requiredRole="instructor"` and `hasRole(role, minimum)` also accept higher roles. Admins and the super admin share `/admin` and `views/Admin/`; only `getAssignableRoles`, `HandOverCard` and erasing differ. `AccountMenu` in the header moves between dashboards, leads to the profile and logs out; `getActiveDashboardRole` tells which one is open, and the menu follows it. `useAssessmentScope` with `AssessmentScopeSwitch` holds "My exams / each institute / All instructors".
- `@/components/layout`: `MainLandmark`, `PageHeader` (page title, description and buttons), `StatusPage`, `AuthPageLayout`, `BrandMark` (the logo).
- `@/components/enrollment`: `StudentPicker` with `useStudentPicker` to find, tick and enroll students. Invalidate `CANDIDATES_KEY` when enrollments change elsewhere.
- `@/components/student-import`: `StudentImport` with `useStudentImport` (keep the hook above any tabs), `ReissueDialog`, `TemporaryPasswords`. Files are read in the browser by `utils/readStudentList.js` and never uploaded.
- `toCsv` and `downloadCsv` in `utils/exportCsv.js` for every CSV: they guard against formulas and keep Urdu readable in Excel.
- Institutes: `useMyInstitutes` and the other hooks in `hooks/useInstitutes.js` read, `useInstituteActions` saves, reports and refreshes. `InstituteKeyNotice` warns about the AI key. Ask `canManage`, `isOwner` and `canCreateAssessments` from the server, never a role name.
- Exams with several subjects: the hooks in `hooks/useExams.js` read, `useExamActions` saves (both action hooks are `useSaveActions` with their query keys), and `utils/exams.js` holds the wording. Ask `can_manage` and `can_edit` of an assessment before offering an action, and `canSeeResults` before linking a student to a result.
- Opening and closing times: `utils/examWindow.js` with `useNow` for students (it counts from the seconds the server sends, because the device clock may be wrong) and `utils/assessmentSchedule.js` for the form.
- Students' exams: `groupExams` and `getExamState` in `utils/studentExams.js` decide what comes first and what can be opened. Marks are listed with `MarkedRow`.
- Choices of a question, in the exam and its preview: `choice` with `choiceOn` or `choiceOff` from `lib/ui.js`, and `ChoiceMark`.
- `useDebouncedCallback` for searching while typing.
- Auth: `GoogleAuthButton`, `useLoginForm`, `useSignupForm`, `NewPasswordField`, `ConfirmPasswordField`, `AuthCardHeader`, `BackToLoginLink`.
- Assessment form: `useAssessmentForm` with `AssessmentFormSections` for Create and Edit. The whole form is one value, converted in `utils/assessmentFormData.js`. Offer `useUndo` with `UndoNotice` instead of asking before an action that can be taken back.
- Assessments: `AssessmentActionButtons` (`mode="chips"` or `"grid"`), `AssessmentMetadataCard`, `useAssessmentDialogs` with `AssessmentDialogs`, `useCloneAssessment`. Users: `useUserManagement` with `UserManagementModals`, `UserManagementTable`.
- Logic: `getErrorMessage(error, fallback)` for API errors, `createStoreRequest` for store loading and error state, `getQuestionType(question)` for a question's type, `getReviewQuestions(results)` for graded answers, `getAttemptSummary(details)` for an attempt's figures, `useUnsavedChanges` with `UnsavedChangesModal` for edit pages, `moveFocusWithArrows` in `utils/arrowKeys.js` for arrow keys in menus and card groups.
- Sources: the hooks in `hooks/useSources.js` read what came from the links (they refresh until all are read) and save the choices; `config/sourceKinds.js` names the kinds and the reasons for leaving parts out.
- Question, choice and answer text may hold formula code. Show it with `FormulaText` from `@/components/assessments/FormulaText.jsx` (`asTyped` for a student's own words), never as a bare string, and submit the original text. `utils/plainMath.js` mirrors the backend's `utils/pdf/plain-math.ts`; a unit test compares them, so change both.
- `utils/studentReport.js` builds the result report of one attempt from the `report` that the server sends: `buildStudentReport` is its text (also shown by `AttemptReportSummary`), `downloadStudentReport` the PDF. `isTeacherCopy` adds the comparison with the class and space for remarks. PDF buttons are `PdfDownloadButton`. jsPDF's own fonts cannot print Urdu, Arabic, Persian or most maths symbols, so `utils/reportText.js` embeds the fonts in `public/fonts/` when the text needs them. Its fixed text is in `utils/reportLabels.js`, in every exam language.
- Import components from their file or barrel; do not add barrels for `views/`, `features/`, `hooks/`, `schemas/` or `utils/`.
- Read a component's props from its source before using it.

## Styling

The look is an exam paper: plain paper surfaces, fountain-pen ink (`primary`) for actions and selection, and the red margin line (`marginLine`) beside page titles and exam questions. A mark that a student got is written in red pen (`redPen`), and nothing else is. To review or redesign a screen, use the `ui-ux` skill.

- No gradients, glows, blurred backgrounds, colored shadows, uppercase tracked labels, greeting titles ("Welcome back"), exclamation marks or icons in colored tiles. Shadows only on things that float: menus and dialogs.
- `primary` is the only accent. Green, amber and red mean a result, a warning or a problem, never decoration. Roles and AI providers get neutral badges. Question types use `series-1` to `series-10`, one each.
- `font-display` (Newsreader) is for page titles, marks in red pen and the home page only. Everything else is IBM Plex Sans, weights 400 to 600.
- Fonts in `app/layout.js` need `adjustFontFallback: false`: the stand-in that Next.js adds is Arial, which has Arabic letters and would be used before our own fonts.
- Questions, choices and answers take `examText` (`examTextSmall` for 14px and less, `examInput` or `examInputSmall` for one-line text boxes) from `lib/ui.js`, with the exam's language as `lang` on or around them. It draws Urdu in Nastaliq and leaves other languages alone. Screens that are not told the language use `detectUrdu`.
- Radius: cards and dialogs `rounded-xl`, controls and panels `rounded-lg`, badges `rounded-md`.
- Figures in `DashboardStatCard` are a label and a number, with no icon or color.
- Each screen starts with what its reader has to do. A page title names the thing itself, without a line above it that repeats the area ("Instructor Portal"). At most two or three buttons are shown for an item, the rest go in `ActionMenu`.
- Order of preference: UI primitive, then a token from `lib/ui.js`, then Tailwind utilities. Repeated patterns become a new `ui.js` export, never a CSS class. `globals.css` holds tokens and animations only.
- Import `cn` from `lib/cn.js`.
- Semantic colors only (`bg-primary`, `bg-background`, `bg-card`, `bg-input`, `text-foreground`, `text-muted-foreground`, `border-border`). Never `indigo-*`, `violet-*`, `purple-*`, `teal-*`, `sky-*`, `slate-*`, `gray-*`, `zinc-*`, `neutral-*` or `stone-*`.
- Status text needs both themes: `text-emerald-700 dark:text-emerald-400`, never a bare `*-400`. Use `StatusBadge` or `statusTone`.
- Page width: `pageInner` for dashboards, `pageInnerNarrow` for forms.
- `text-balance` on headings, `text-pretty` on paragraphs. Use `@container` queries inside reusable cards.
- Long lists: `[content-visibility:auto] [contain-intrinsic-size:1px_180px]`.
- Icons from `react-icons/fa` or `react-icons/fi`; no emoji in UI. Transitions 150-300ms, respecting reduced motion.

## Accessibility and RTL

- Contrast at least 4.5:1 in both themes. Touch targets at least 44px (`min-h-11`). Visible `focusRing` on interactive elements. `aria-label` on icon-only buttons.
- Every page has one `MainLandmark`.
- Logical properties only: `text-start`/`text-end`, `ms-*`/`me-*`, `ps-*`/`pe-*`; never `text-left`/`text-right`. Set `dir` from the assessment language. Exam strings come from `utils/translations.js`.
- Exam timer: `role="timer"`, `aria-live="off"`, `font-mono tabular-nums`. `ExamTimerAnnouncer` tells the time only at the marks in `utils/examSession.js`: `VISIBLE_TIME_MARKS` as a toast for everyone, the others to screen readers only.
- Dialogs contain scrolling with `overscroll-behavior: contain`; never change `overflow` on `body`. Give each modal its own state, or use `{ type, data }`.
- Never set `user-select: none` on readable text.

## Forms

- `react-hook-form` with a Zod schema from `src/schemas/`; existing small forms use `hooks/useFormFields.js`. Use `react-hot-toast` or `Modal`, never `alert()`.
- Link errors with `aria-errormessage` and `aria-invalid`; style with `:user-invalid`, not `:invalid`.
- When handling Enter yourself, first `if (event.nativeEvent?.isComposing) return;`.
- Password rules live in `schemas/fields.js` and must match the backend. New-password forms use `NewPasswordField` and live confirm-match feedback.

## Tests

- Unit: `node --test`, `src/**/*.test.js`. E2E: Playwright in `e2e/`.
- After a build under local PM2, run `npx pm2 restart all`, or stale chunks are served.
- Analytics pages are built from `components/analytics/`: `AnalyticsContent` (loading, errors, figures, monthly line), `AnalyticsTable` (search, pages, CSV) and `ProgressChart` (SVG line with arrow keys and a table). PDF reports start with `createReport` (`utils/reportPage.js`).
- Do not reintroduce `chart.js`, `recharts`, `lodash`, `html2canvas` or `@react-oauth/google`.
