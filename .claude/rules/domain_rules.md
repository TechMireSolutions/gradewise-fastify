---
description: "Gradewise business rules: roles, assessment lifecycle, question types, grading, languages, feedback and physical papers."
paths:
  - "grade-wise-ai-backend-fastify/src/modules/assessments/**"
  - "grade-wise-ai-backend-fastify/src/modules/student-assessments/**"
  - "grade-wise-ai-backend-fastify/src/modules/student-analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/instructor-analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/admin/**"
  - "grade-wise-ai-backend-fastify/src/constants/**"
  - "grade-wise-ai-backend-fastify/src/queue/**"
  - "grade-wise-ai-backend-fastify/src/utils/pdf/**"
  - "grade-wise-ai-backend-fastify/src/utils/docx/**"
  - "grade-wise-ai-backend-fastify/src/modules/physical-papers/**"
  - "grade-wise-ai-frontend-next/src/views/Instructor/**"
  - "grade-wise-ai-frontend-next/src/views/Student/**"
  - "grade-wise-ai-frontend-next/src/features/assessments/**"
  - "grade-wise-ai-frontend-next/src/features/student-assessment/**"
  - "grade-wise-ai-frontend-next/src/components/assessments/**"
  - "grade-wise-ai-frontend-next/src/components/paper/**"
globs: "grade-wise-ai-backend-fastify/src/modules/assessments/**, grade-wise-ai-backend-fastify/src/modules/student-assessments/**, grade-wise-ai-backend-fastify/src/modules/student-analytics/**, grade-wise-ai-backend-fastify/src/modules/instructor-analytics/**, grade-wise-ai-backend-fastify/src/modules/analytics/**, grade-wise-ai-backend-fastify/src/modules/admin/**, grade-wise-ai-backend-fastify/src/constants/**, grade-wise-ai-backend-fastify/src/queue/**, grade-wise-ai-backend-fastify/src/utils/pdf/**, grade-wise-ai-backend-fastify/src/utils/docx/**, grade-wise-ai-backend-fastify/src/modules/physical-papers/**, grade-wise-ai-frontend-next/src/views/Instructor/**, grade-wise-ai-frontend-next/src/views/Student/**, grade-wise-ai-frontend-next/src/features/assessments/**, grade-wise-ai-frontend-next/src/features/student-assessment/**, grade-wise-ai-frontend-next/src/components/assessments/**, grade-wise-ai-frontend-next/src/components/paper/**"
alwaysApply: false
trigger: glob
---

# Domain rules

## Roles

- `super_admin`: everything, including admins and AI provider keys. Only super admins may grant or change the super admin role (`canChangeUserRole`).
- `admin`: manages admins, instructors and students, plus everything instructors can do.
- `instructor`: own assessments, enrollment and analytics; registers students. May find and enroll any student (`assessments-candidates.service.ts`), seeing only name, email, registration date and whether the student joined by themselves, through this instructor or through someone else. Never who that someone is, and never other instructors' assessments or results.
- `student`: enrolled assessments and own results only.
- Nobody changes their own role.

## Assessments

- An assessment has a title, AI directives, language, `maxAttempts` (default 1), optional public source links and one or more question blocks. There are no file uploads: links are "Anyone with the link" Google Drive PDFs or public web pages.
- Block defaults: 5 questions, 60 seconds each, +1 mark, -0.25 for a wrong answer.
- Types: `multiple_choice` (4 options), `short_answer`, `fill_in_the_blank`, `true_false`, `matching` (3 left, 4 right).
- A block may have its own AI `instructions`, `difficulty` and PDF page range (`page_from`, `page_to`). `describeBlockGuidance` writes them into every prompt; they add to the whole-exam prompt and win over it, for that block only. The whole-exam prompt is optional with a link or when every block has instructions. A page range without readable pages falls back to the whole PDF with a warning: it must never stop an exam.
- Assessments can be edited and deleted even after students have taken them. Deleting also removes enrollments, attempts, questions and answers in one transaction, and the UI must warn first (`AssessmentDeleteModal`).
- Students are enrolled in bulk through `POST /api/assessments/:id/enrollments`, which skips those already enrolled. Its undo never removes a student who has started the exam.
- Many students are registered at once through `POST /api/students/import` (500 per request, 1,000 new accounts per instructor per day). Accounts and enrollments are saved together, and existing accounts are never changed. `POST /api/students/reissue` works only for students this instructor registered who have never signed in: anything wider would let an instructor take over an account.
- Cloning (`POST /api/assessments/:id/clone`) copies details and blocks in one transaction, prefixes the title with "Clone of " and resets `is_executed`.

## Taking an exam

- Each attempt gets its own generated questions. Students must be enrolled and within `maxAttempts`. Reopening resumes the open attempt.
- The server owns the clock (`attempt-timing.ts`). Late submissions are rejected and the attempt is closed.
- Never send correct answers, rubrics, the AI prompt, block AI settings or source links to a student before submission.

## Grading

- Multiple choice, true/false and matching are graded locally. Matching needs every pair correct, in any order. `true-false.ts` understands English, Urdu, Arabic and Persian words.
- Short answers and blanks: an exact match (ignoring case and outer spaces) is graded locally; the rest go to the AI in one batch and can earn partial marks.
- Negative marks apply only to wrong, non-empty, locally graded answers. Blank answers score 0, and the total never goes below 0.
- If the AI fails, the answer stays ungraded (`isCorrect: null`) and is retried later. Never mark it wrong.

## Languages

`en` is LTR; `ur`, `ar` and `fa` are RTL. Questions, feedback, interface text and layout direction follow the language chosen for the exam.

## After submission

Students see their score, each question with their answer, the correct answer and any grading feedback, plus rule-based (not AI) study recommendations.

Not built, so do not assume them: on-demand AI explanations, source passages in feedback.

## Physical papers

`POST /api/assessments/:id/print` returns one file: `document: "paper"` for one `version`, or `"answer_key"` for all versions, as `format` `pdf` or `docx`. It stores nothing. The student paper never contains answers.

- Questions are grouped into sections by type. `columns` (A5 always uses one) and `sectionStart` control the layout. `PageFlow` moves a question whole to the next column or page; draw through `ctx.print` and `ctx.flow`, never at fixed page positions.
- `sectionAttempts` ("Attempt any N of M", by question type) counts only N questions in the marks. It applies only when N is below the count and all marks in the section are equal; the backend (`getAttempt`) and the dialog (`getPaperFacts`) must agree.
- Versions: `buildPaperVersion` orders questions and choices from the version number and the question text, never at random, so the paper, its preview and its key agree. Version 0 keeps the given order.
- Matching columns are stored aligned, so the paper shuffles column B when it is drawn and the answer key shows the printed letter.
- Word files (`utils/docx/`) share the order, wording and rules of the PDF through `buildPaperVersion` and the helpers in `utils/pdf/`. Answer sheets and watermarks are PDF only.
- `toCleanText` turns formula code into plain symbols, and DejaVu Sans prints characters the main font lacks. What still cannot be printed goes into the `X-Unprintable-Text` header; never drop text silently.
- `POST /api/assessments/:id/preview-questions/replace` writes one new question with AI. It fails rather than repeat a question or return a placeholder.
- RTL text needs the bundled fonts. PDFKit does not order right-to-left words, so `rtl-text.ts` does.
- The dialog loads the questions once and sends them with every print request, so previews never call the AI again.
- Saved papers (`physical_papers`, `/api/assessments/:id/papers`) hold answers, so every endpoint goes through `loadAssessmentForManagement`. The dialog saves by itself after each change. An update must name the current `revision`; an older one gets 409. A downloaded paper is locked in the dialog and changed only as a copy, because its key is already printed.
- Defaults for the next paper persist in `localStorage` under `gradewise_paper_settings`. The logo is kept only there and never saved with a paper. The browser turns the logo into a small JPEG, which is the only format the endpoint takes.
