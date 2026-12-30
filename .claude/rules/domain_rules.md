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
  - "grade-wise-ai-frontend-next/src/views/Instructor/**"
  - "grade-wise-ai-frontend-next/src/views/Student/**"
  - "grade-wise-ai-frontend-next/src/features/assessments/**"
  - "grade-wise-ai-frontend-next/src/features/student-assessment/**"
  - "grade-wise-ai-frontend-next/src/components/assessments/**"
  - "grade-wise-ai-frontend-next/src/components/paper/**"
globs: "grade-wise-ai-backend-fastify/src/modules/assessments/**, grade-wise-ai-backend-fastify/src/modules/student-assessments/**, grade-wise-ai-backend-fastify/src/modules/student-analytics/**, grade-wise-ai-backend-fastify/src/modules/instructor-analytics/**, grade-wise-ai-backend-fastify/src/modules/analytics/**, grade-wise-ai-backend-fastify/src/modules/admin/**, grade-wise-ai-backend-fastify/src/constants/**, grade-wise-ai-backend-fastify/src/queue/**, grade-wise-ai-backend-fastify/src/utils/pdf/**, grade-wise-ai-frontend-next/src/views/Instructor/**, grade-wise-ai-frontend-next/src/views/Student/**, grade-wise-ai-frontend-next/src/features/assessments/**, grade-wise-ai-frontend-next/src/features/student-assessment/**, grade-wise-ai-frontend-next/src/components/assessments/**, grade-wise-ai-frontend-next/src/components/paper/**"
alwaysApply: false
trigger: glob
---

# Domain rules

## Roles

- `super_admin`: everything, including admins and AI provider keys. Only super admins may grant or change the super admin role (`canChangeUserRole`).
- `admin`: manages admins, instructors and students, plus everything instructors can do.
- `instructor`: own assessments, enrollment and analytics; registers students.
- `student`: enrolled assessments and own results only.
- Nobody changes their own role.

## Assessments

- An assessment has a title, AI directives, language, `maxAttempts` (default 1), optional public source links and one or more question blocks. There are no file uploads: links are "Anyone with the link" Google Drive PDFs or public web pages.
- Block defaults: 5 questions, 60 seconds each, +1 mark, -0.25 for a wrong answer.
- Types: `multiple_choice` (4 options), `short_answer`, `fill_in_the_blank`, `true_false`, `matching` (3 left, 4 right).
- Assessments can be edited and deleted even after students have taken them. Deleting also removes enrollments, attempts, questions and answers in one transaction, and the UI must warn first (`AssessmentDeleteModal`).
- Cloning (`POST /api/assessments/:id/clone`) copies details and blocks in one transaction, prefixes the title with "Clone of " and resets `is_executed`.

## Taking an exam

- Each attempt gets its own generated questions. Students must be enrolled and within `maxAttempts`. Reopening resumes the open attempt.
- The server owns the clock (`attempt-timing.ts`). Late submissions are rejected and the attempt is closed.
- Never send correct answers, rubrics, the AI prompt or source links to a student before submission.

## Grading

- Multiple choice, true/false and matching are graded locally. Matching needs every pair correct, in any order. `true-false.ts` understands English, Urdu, Arabic and Persian words.
- Short answers and blanks: an exact match (ignoring case and outer spaces) is graded locally; the rest go to the AI in one batch and can earn partial marks.
- Negative marks apply only to wrong, non-empty, locally graded answers. Blank answers score 0, and the total never goes below 0.
- If the AI fails, the answer stays ungraded (`isCorrect: null`) and is retried later. Never mark it wrong.

## Languages

`en` is LTR; `ur`, `ar` and `fa` are RTL. Questions, feedback, interface text and layout direction follow the language chosen for the exam.

## After submission

Students see their score, each question with their answer, the correct answer and any grading feedback, plus rule-based (not AI) study recommendations.

Not built, so do not assume them: on-demand AI explanations, source passages in feedback, DOCX papers, bulk user registration.

## Physical papers

`POST /api/assessments/:id/print` streams a PDF; nothing is stored. Header details, page size and font sizes are configurable, and font sizes persist in `localStorage` under `gradewise_paper_settings`. RTL text needs the bundled fonts. Matching columns are stored aligned, so the paper shuffles column B when it is drawn and the answer key shows the printed letter.
