---
description: "Gradewise business rules: roles, assessment lifecycle, question types, grading, languages, feedback and physical papers."
paths:
  - "grade-wise-ai-backend-fastify/src/modules/assessments/**"
  - "grade-wise-ai-backend-fastify/src/modules/student-assessments/**"
  - "grade-wise-ai-backend-fastify/src/modules/student-analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/instructor-analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/analytics/**"
  - "grade-wise-ai-backend-fastify/src/modules/admin/**"
  - "grade-wise-ai-backend-fastify/src/modules/institutes/**"
  - "grade-wise-ai-backend-fastify/src/modules/student-import/**"
  - "grade-wise-ai-backend-fastify/src/constants/**"
  - "grade-wise-ai-backend-fastify/src/queue/**"
  - "grade-wise-ai-backend-fastify/src/utils/pdf/**"
  - "grade-wise-ai-backend-fastify/src/utils/docx/**"
  - "grade-wise-ai-backend-fastify/src/modules/physical-papers/**"
  - "grade-wise-ai-frontend-next/src/views/Instructor/**"
  - "grade-wise-ai-frontend-next/src/views/Student/**"
  - "grade-wise-ai-frontend-next/src/features/assessments/**"
  - "grade-wise-ai-frontend-next/src/features/institutes/**"
  - "grade-wise-ai-frontend-next/src/features/student-assessment/**"
  - "grade-wise-ai-frontend-next/src/components/analytics/**"
  - "grade-wise-ai-frontend-next/src/components/assessments/**"
  - "grade-wise-ai-frontend-next/src/components/paper/**"
globs: "grade-wise-ai-backend-fastify/src/modules/assessments/**, grade-wise-ai-backend-fastify/src/modules/student-assessments/**, grade-wise-ai-backend-fastify/src/modules/student-analytics/**, grade-wise-ai-backend-fastify/src/modules/instructor-analytics/**, grade-wise-ai-backend-fastify/src/modules/analytics/**, grade-wise-ai-backend-fastify/src/modules/admin/**, grade-wise-ai-backend-fastify/src/modules/institutes/**, grade-wise-ai-backend-fastify/src/modules/student-import/**, grade-wise-ai-backend-fastify/src/constants/**, grade-wise-ai-backend-fastify/src/queue/**, grade-wise-ai-backend-fastify/src/utils/pdf/**, grade-wise-ai-backend-fastify/src/utils/docx/**, grade-wise-ai-backend-fastify/src/modules/physical-papers/**, grade-wise-ai-frontend-next/src/views/Instructor/**, grade-wise-ai-frontend-next/src/views/Student/**, grade-wise-ai-frontend-next/src/features/assessments/**, grade-wise-ai-frontend-next/src/features/institutes/**, grade-wise-ai-frontend-next/src/features/student-assessment/**, grade-wise-ai-frontend-next/src/components/analytics/**, grade-wise-ai-frontend-next/src/components/assessments/**, grade-wise-ai-frontend-next/src/components/paper/**"
alwaysApply: false
trigger: glob
---

# Domain rules

## Roles

- Each role can do everything the roles below it can, on the server and in every lower dashboard. Lower roles never gain anything from this. The order is defined once per app: `hasRole` in backend `constants/roles.ts` and frontend `config/roles.js`. Use it for access instead of comparing roles.
- `super_admin`: there is exactly one (a unique index). Works in the same dashboard (`/admin`) and with the same rights as an admin, and is the only one who manages admins, sees and changes the Settings page (`/admin/settings`: mail account, limits and times, sign-in protection, exam defaults, site name and contact, reCAPTCHA, Google sign-in), which could lock people out or redirect their sign-in, erases personal data and hands the role over (`handOverService`; never by a role change).
- `admin`: manages instructors, students, institutes, AI provider keys and system health, and may manage every instructor's assessments. Sees other admins and the super admin but never changes them. Lists show their own first; `scope=all` (admins only) shows everyone's with the owner's name.
- `instructor`: own assessments, enrollment and analytics; registers students. For private work finds only their own students: those they registered or already teach. Others only by exact email address (import). Never sees who registered a student, nor other instructors' assessments or results.
- `student`: enrolled assessments and own results only.
- Nobody changes their own role. Who may change whom is decided only in `canManageAccount` and `canGiveRole` (`constants/roles.ts`); the user list sends the answer as `canManage`, so the frontend never repeats the rule.
- Accounts are never deleted. Stopping one (`stopped_at`) signs the person out and blocks every way of signing in; their exams, students and results stay and their students go on. Erasing, on the person's request, removes the personal data of a stopped account for good and keeps the results under "Deleted user". It is refused while they work in an institute, so that someone takes over their assessments first. An erased account never starts again.
- `activity_log` records who changed accounts, AI keys and institutes. Both roles read it and nothing changes it, except that erasing someone removes their name. Never put a key or password in it.
- Whoever takes an exam is its student, whatever their role: check whether it is their own attempt before checking the role, or an admin sees the answers of an exam they are still taking.
- Staff take an exam they manage through `POST /api/assessments/:id/enrollments/me`, with the usual timer, attempt limit and grading. `assessment_attempts.is_staff`, set at the start, keeps those attempts out of every class figure (`isStudentAttempt`), even if the person's role changes later. Lists for finding or importing students privately show only the role `student`.

## Institutes

- `users.role` is the site-wide role. What someone is inside an institute is `institute_members.role` (`owner`, `admin`, `teacher`, `student`), one per person and institute, and it never changes `users.role`, except that a `student` who accepts a staff invitation becomes `instructor`. Someone may teach in one institute and study in another, so inside an institute check the membership, never `users.role`.
- Site admins create an institute, name its owner, and can do everything an owner can. Only an owner adds or removes owners and admins; the last owner cannot leave. The short `code` never changes.
- `institute-access.ts` holds every institute check. An institute the requester does not belong to answers 404, as if it did not exist.
- `assessments.institute_id` is null for private assessments and is set only on creation. Access is decided only in `decideAssessmentAccess` (`assessments-common.ts`): `manage`, `content` (see "Shared exams"), `view` or `none`. Institute owners and admins get nothing on private assessments, not even on those of their own teachers. Use `loadAssessmentForViewing` for reading results, `loadAssessmentForWriting` for questions and papers, and `loadAssessmentForManagement` for everything else.
- Which students someone may find and enroll is decided only in `enrollableStudents`. The search and every write use it, because hiding a student from a search does not protect them.
- Switches, on `institutes`: `teacher_student_access` (whole institute or own classes), `teachers_can_create`, `teachers_can_change_marks`, `admin_assessment_access` (edit or view, changed only by an owner), `allows_private_use` (whether teachers may use the institute's students privately) and `ends_at_close`.
- People leave through `left_at`; the row stays for the history. When a teacher leaves, a manager picks who takes over their assessments (`mayHandOverTo`: admins who may only view cannot pick an admin, themselves included) and the teacher gets private copies without students or results. A student who leaves loses only enrollments they have not started.
- Classes belong to a `school_year`. `enrollments.class_id` keeps the class a student was in when enrolled, so moving them later does not change old figures.
- AI for an institute's assessments is paid with the institute's own Gemini key: `resolveAssessmentAiKey` and `resolveGradingKey` (`config/assessment-ai-key.ts`) are the only way to choose a key. Never fall back to the platform's keys or a student's key. Without a working key the exam does not start, no attempt is used and the managers see why. Only an owner saves or removes the key.
- Students an institute registers may have no email (`users.email` is null). They sign in with `CODE-ROLL`, such as `CITY-1042`; `auth/sign-in-name.ts` is the only place that builds, reads and looks up these names. A sign-in name never opens an account that has an email. Such an account is always a `student` (a database check), always has a roll number while in the institute, and gets temporary passwords, never links.
- Roll numbers are given out again, so a student without email is found by roll number and name together (`matchByRollNumber`): by number alone, a new student would get an earlier one's account.
- Staff join only through an emailed one-time link. Never show the link or its token to the person who invited them: they may have registered that account and would know its password. Accepting asks for a new password in that case.

## Assessments

- An assessment has a title, AI directives, language, `maxAttempts` (default 1), optional public source links and 1 to 20 question blocks, some of them about a passage. There are no file uploads: links are public PDFs (Google Drive or any website), Google Docs or web pages.
- What the form of a new assessment starts with (time and marks per question type, marks lost, attempts, pass mark) comes from the settings. Changing them never changes an existing assessment.
- One question takes at most 10 minutes, a long answer 3 hours (`maxSeconds` in both definitions).
- An exam has one time limit: the sum of its questions' times (`computeTotalDurationSeconds`). A question has no limit of its own, so never show a clock for it or move the student on.
- Types: `multiple_choice` (2 to 6 options, usually 4), `short_answer`, `fill_in_the_blank`, `true_false`, `matching` (2 to 10 pairs, usually 4), `multiple_select` (4 to 6 options, at least 2 right), `ordering` (3 to 8 items), `categorizing` (2 to 5 groups, 6 to 12 items), `numerical` (one number), `long_answer` (an essay of 50 to 3,000 words, usually 300).
- What only one type offers is in `question_blocks.settings`, and each definition names its own: `style` of multiple choice (assertion and reason, statements I to III, scenario), `extraItems` of matching (0 to 3 that fit nothing), `blanks` (1 to 10) and `wordBank`, `items` of ordering, `groups` and `groupItems` of categorizing, `wordLimit` of long answers. Null, as in older blocks, is a plain question; only new blocks in the form start with one extra item. `thinking_level` (knowledge to analysis) is for the prompt and the teacher's summary only.
- The app, not the AI, writes what must be exact (`complete` in a definition): the four choices of an assertion and reason, and the choices and key of statements. They are in `fixed-choices.ts` in every language, and nothing ever mixes them.
- Several blanks are stored and answered as a JSON list in the order of the blanks; a word bank is the question's `options`. Extra matching items are stored apart (`extraItems`) so that the key stays clear, and reach students only mixed into the second column.
- Answers of several parts are stored as the texts themselves: a JSON list for multiple select (right choices) and ordering (right order), a JSON object from item to group for categorizing, whose items and groups are kept like matching columns. Ordering is always shown with no two neighbours right (`shuffledApart`), on screen and on every paper version. The unit of a numerical question is its only option.
- Numerical: the AI also returns its calculation, which `numbers.ts` works out again (never `eval`). A mismatch makes the question unusable, and the calculation is never stored or shown. `readNumber` accepts Urdu, Arabic and Persian digits; the exam screen has the same function, and both are tested with `numbers.cases.json`.
- Each type is defined once per app: backend `modules/assessments/question-types/` (prompt, reading the reply, languages, marking, what students see, paper), frontend `config/questionTypes/` (names, defaults, limits, form, marking in words, readable answers). Other code asks the definition (`findQuestionType`) and never compares type names. Both are tested with `question-types.cases.json`.
- Long answers: each question keeps its `word_limit`, and a question that has one is a long answer, so ask for the limit, never for the type. Only the words up to the limit are marked (`takeWords`). The student sees a counter and is told when the limit is passed, but can always hand in. Both apps count alike (`word-count.cases.json`).
- To add a type: its name in `questionTypeEnum` with a migration, a definition in each app, a line in the cases file, its name in `reportLabels.js` and `paperTranslations.js`, and its component in `SHARED_ANSWERS` (or `EXAM_ANSWERS` and `PREVIEW_ANSWERS` when the exam and the preview differ). Another `paper` layout also needs code in `utils/pdf/`, `utils/docx/` and the paper editor.
- A block may have its own AI `instructions`, `difficulty` and PDF page range (`page_from`, `page_to`). The question prompt includes them; they add to the whole-exam prompt and win over it, for that block only. The whole-exam prompt is optional with a link or when every block has instructions. A page range without readable pages falls back to all of the content with a warning: it must never stop an exam.
- Passages (`passages`, at most 10) are texts with question blocks of any type about them. A block, a generated question and a question on paper name theirs by its place in the list (`passage`, null without one), so whoever removes or moves a passage must renumber them. A passage without questions is refused when saving and left out when printing. Blocks without a passage come first, then those of each passage in turn. The form keeps client ids and turns them into places when it saves (`utils/passages.js`).
- The text of a passage is `pasted` (never changed, never sent back from the AI, the only choice to recommend for Quran, Hadith and poetry), an `excerpt` that `passage-excerpts.ts` cuts from the links at sentence ends, or written by `ai`, which costs one more call for each exam. `exam-writer.ts` gets the texts first, then has the questions of each passage written together from that text alone.
- Links: `classifySourceLink` (backend `utils/google-links.ts`) and `getSourceLinkKind` (frontend `utils/sourceLinks.js`) are the same rules, tested with the same `google-links.cases.json`: change both. Everything reads links through `source-links.ts`, so "Check" in the form and exam generation always agree. A failed link is reported to the instructor with its reason, never only logged, and never blocks saving.
- An exam with no readable link, no whole-exam instructions, no block instructions and no passage stops with `NOTHING_TO_WRITE_FROM`: never let the AI invent questions from the title. It does not use up an attempt, and the student sees no link or reason.
- Everything that tells the AI how to write questions is in `modules/assessments/`: `question-types/` (each type's rules and reply fields), `prompts/exam-languages.ts` (each language) and `prompts/question-prompt.ts` (`buildQuestionPrompt`, the only builder). Never write such rules anywhere else, in another language or in the frontend: copies drift apart. Rules are in English for every exam language. The AI Prompt tab shows the real prompt or an error, never an approximation.
- `writeQuestions` writes every exam, preview and replacement in replies small enough to finish. It matches questions by number, keeps the complete ones of a cut reply and asks again only for the missing ones. A question that is still missing is marked `is_placeholder` and shown as unwritten, never as a real question, and never printed.
- `question-checks.ts` checks what a prompt cannot guarantee. Unusable questions (`isUsable`) are never kept. Those not as asked (`isAsAsked`: option count, script, blank) are asked for once more, then used after all, so that the check never stops an exam. The app mixes the choices, because models put the correct one first. The AI's `reason` is never stored or shown.
- Many Urdu and Arabic PDFs (Canva above all) look right but hold damaged text. `utils/pdf/text-layer.ts` repairs what has all its letters and finds what does not (`isBrokenText`). Damaged pages are read by AI from pictures of them (`page-pictures.ts`, purpose `pdf`, paid with the key of the exam, kept by file content in Redis). A page that stays unread is left out and named in the coverage warning: never write questions from damaged text. The link check only counts such pages (`picturePages`), because it must stay free.
- What instructions say about the content (topics and how many questions each gets, pages to leave out, connections) is read by one AI call in any language (`instruction-focus.ts`), kept by content for all students. Never look for words in instructions: they come in every language and may say "do not". Code works out the rest, so that numbers hold over all calls of an exam. A block's topic wins over that of the exam, and a page range over both. Too few pages, none, or a failed call give a warning and never stop an exam.
- A question is connected with a second page only when the instructions ask for it: with a page about the topic they name, else one that `related-pages.ts` finds to be about the same things, else the book's chapters.
- An exam is written in several calls that do not see each other. Whatever counts for the whole exam or block (a mix of difficulties, "exactly two questions") must be worked out from the question's place (`place`, `describePart`), also when a question is asked for again.
- When rules in the prompt disagree, its "WHICH RULE WINS" decides: format and size, language, a block's instructions, its difficulty and thinking level, the exam's instructions. Give every new kind of rule a rank there.
- Source text is cleaned and split by code, never by AI: `html-text.ts` (web pages), `content-cleaning.ts` (PDF pages), `front-matter.ts` (cover, contents, publisher's details), `content-chunks.ts` (parts). Raise `SOURCE_TEXT_VERSION` when sources are read better, so that prepared exams are written again. Exams and the link check's analysis (`content-analysis.ts`) must use the same parts, so that the suggested number of questions is true. The analysis returns counts, never the text. The suggestion itself is `questionSuggestion.js` in the frontend.
- Every student pays for a new exam, so keep prompts and replies short. A question gets one part of a page (`CHARS_PER_QUESTION` in `content-chunks.ts`), and the book's chapters only when a question connects them. Ask the AI only for what the app cannot build: `combineTranslations` makes the four-language texts. A size test in `question-prompt.test.ts` fails when the prompt grows.
- After changing a prompt, run `npm run prompts:check` in the backend and read the questions. It uses the real AI and costs a little.
- Saving an edit keeps the ids of existing blocks (saved papers point to them) and their order in `question_blocks.position`. `assessments.revision` guards against replacing someone else's edit: a stale one gets 409, and leaving it out replaces on purpose.
- Marks have at least 0.01 and at most two decimals.
- `assessment_templates` and `assessment_drafts` are private to their owner. A template never keeps the title or links. There is one draft per instructor; it is deleted when the assessment is created and after `draftDays` of the settings. Never keep drafts in browser storage: computers are shared.
- Assessments can be edited and deleted even after students have taken them. Deleting also removes enrollments, attempts, questions and answers in one transaction, and the UI must warn first (`AssessmentDeleteModal`).
- Students are enrolled in bulk through `POST /api/assessments/:id/enrollments`, which skips those already enrolled. Its undo never removes a student who has started the exam.
- Many students are registered at once through `POST /api/students/import` (500 per request, 1,000 new accounts per person per day unless the settings say otherwise), privately or, for managers, into an institute and a class. Accounts and enrollments are saved together, and existing accounts are never changed. `POST /api/students/reissue` works only for students who have never signed in and whom this instructor registered privately or this institute registered: anything wider would let someone take over an account. The one exception is `mayGetNewSignIn`: the institute's owner and admins may always give a new password to its current students without email, who have no other way to recover.
- `opens_at` and `closes_at` are optional. New attempts start only between them (`exam-window.ts`). `ends_at_close` decides whether closing ends running exams; for an institute's assessments the institute's own switch wins, so read it through `examWindowColumns`. An attempt keeps the closing time it started with in `assessment_attempts.closes_at`: a later change can give more time, never less (`resolveForcedEnd`).
- `prepared_exams` holds exams the worker writes in the two hours before opening, so that a class can start in the same minute. They contain answers: never send them. `getExamFingerprint` tells whether one is still valid; it covers what the questions are written from, never dates or `revision`. Without a prepared exam (no worker, an edit, another language) the exam is written at the start as before.
- Cloning (`POST /api/assessments/:id/clone`) copies details, passages and blocks, without dates, in one transaction, prefixes the title with "Clone of " and resets `is_executed`.

## Shared exams

- An exam (`exams`, `modules/exams/`) combines up to 20 assessments, its subjects, through `assessments.exam_id`. `owner_id` is null when an institute's managers run it and give each subject to a teacher. Otherwise it is the teacher whose own assessments it combines, and then every subject must be theirs. Access is decided only in `decideExamAccess`.
- `is_assigned` marks a subject of an institute-run exam. Its teacher gets `content`: questions, papers and results, but not the title, attempts, dates, students or deletion. Teachers never see a colleague's subject, nor the exam as a whole.
- A new subject has `is_ready = false` until its question blocks are saved. Until then nobody can start it, it is not prepared, and nobody is absent from it.
- The ticks of students and subjects are the normal `enrollments`, so an optional subject is simply one without enrollment. A new subject takes everyone in the exam; an existing assessment keeps its own students. One exam compares each student in one class only.
- `exam-result.ts` calculates every result, without the database. Only the student's own subjects count, by the latest completed attempt. A closed subject that was missed counts 0. The result is "so far" while a subject is open, running or ungraded, and has no verdict until then. Rank and class average are within the class, equal results share a rank, and staff are left out.
- `release_mode` is `manual` (hidden until `released_at` is set) or `at_once`. `hasVisibleResult` (`analytics/shared.ts`) is the one rule for it: everything that shows students their own results must use it (`visibleAttemptsOf`), the reply to submitting included. Students never get other students' names or marks.
- A subject that students have taken leaves its exam only after the results are released, because nothing would hold them back any more. Unwritten subjects are deleted with their exam, written ones stay as single assessments.

## Analytics

- Every average, pass rate and progress line comes from `latestResults` (`analytics/results.ts`): each student's latest completed attempt per assessment, in percent, never raw marks. Results still being graded are counted apart and left out of averages. Exams with several subjects come from `exam-result.ts`. The frontend only shows figures; it never calculates an average.
- Everyone sees their own scope only: students their visible results (`/student-analytics/report`), teachers the assessments they own (`/instructor-analytics/summary`), an institute's owner and admins that institute without private work (`/institutes/:id/analytics`), site admins everything by institute and teacher (`/admin/analytics`).
- `source` is `all`, `private`, `teacher-<id>` or `institute-<id>`; `getSource` in the frontend builds the same keys.
- The result report of one attempt comes from `getAttemptReport` (`analytics/attempt-report.service.ts`). Rank, class average and highest mark are for staff only: a reply to the student never holds them (`withComparison: false`).
- A report card shows only what the student may see, also when an owner opens it. The owner's list of students does count results that are not released yet, and says so.
- Every student gets different questions, so there are no "hardest questions": `getWeakestQuestionTypes` compares question types instead.

## Taking an exam

- Each attempt gets its own generated questions. Students must be enrolled and within `maxAttempts`. Reopening resumes the open attempt.
- The server owns the clock (`attempt-timing.ts`). Submissions later than `graceSeconds` of the settings are rejected and the attempt is closed.
- Never send correct answers, rubric points, the AI prompt, block AI settings, passage instructions or source links to a student before submission.
- `generated_passages` keeps the texts of an attempt as the student read them, so later edits never change them. The passage stays in place and keeps its scroll position while the student moves between its questions.

## Grading

- Only short answers and blanks can go to the AI. All other types are graded locally. `true-false.ts` understands English, Urdu, Arabic and Persian words.
- How a block is marked is its `marking` setting (`assessments/marking.ts`; frontend `utils/blockMarking.js` in the form, `utils/markingRules.js` for every wording shown). Matching: marks for each pair, or all or nothing. Blanks: same meaning, or the exact word only (no AI). Multiple select, ordering and categorizing: `partial` marks or all or nothing. Numerical: a `margin` (exact, an amount or a percentage) that students are told. Short and long answers: 1 to 5 criteria whose weights add up to 100%. Null, as in older blocks, means all or nothing, same meaning, and one AI score. Each question keeps a copy, so edits never change an exam that was written.
- Students see these rules before, during and after the exam. They give away no answers; `rubricPoints` do, and stay hidden until submission.
- Marking sets (`modules/marking-sets/`, `marking_sets`) keep a question type's marks, penalty and marking under a name, for one person or for an institute, whose managers change them. A block copies what it uses and remembers the set in `marking_set_id`, so editing or deleting a set never changes an assessment: the form offers the change (`utils/markingSets.js`).
- `institutes.teachers_can_change_marking` off means that its teachers, not its owner and admins, must use an institute set for every type that has one. `chooseMarkingSets` decides this on the server by comparing values. Unchanged older blocks and copies of an assessment keep their marking. Private assessments are never affected.
- A criterion may have a `description` of what earns its marks: the AI follows it, and students see it wherever they see the criterion.
- With criteria the AI returns one score for each, and the server limits it to the criterion's share. A reply without a readable score for each leaves the answer ungraded.
- Long answers (`long-answer-grading.ts`) go to the AI one at a time and twice, with a comment for each criterion. The mark is the average. When the two differ by more than 20% of the marks, or only one worked, `student_answers.needs_review` is set. When both fail, the answer stays ungraded for the next sweep. This costs twice the AI calls on purpose.
- `assessments.long_answer_release` is `at_once` or `after_review`, and counts for exams already handed in. After review, a result with a long answer that nobody has reviewed is hidden from its student and left out of every average and exam result. `analytics/long-answer-review.ts` is the one rule for it (`hasVisibleResult`, `isGrading`, `isToReview`). Empty answers and staff attempts never wait.
- "To review" on the analytics page lists the long answers that wait: all of them after review, otherwise only the unsure ones. A teacher confirms a mark or changes it, and both set `reviewed_at`. Who may is decided by `findMarkRefusal`, and never one's own exam. Students are never told that a mark is unsure.
- Partial marks: multiple select gives right/all right minus wrong/all wrong, never below 0, so choosing everything earns nothing; ordering a share for each item directly followed by the right one; categorizing a share for each item in its group.
- Each of several blanks earns an equal share, kept in the breakdown like a criterion. Right and empty ones are judged by the app, and only the others by the AI. With a word bank nothing goes to the AI.
- Short answers and blanks: an exact match (ignoring case and extra spaces) is graded locally; the rest go to the AI in one batch and can earn partial marks.
- Negative marks apply only to wrong, non-empty, locally graded answers; with marks for each part (pair, blank, choice, item), only when none is correct. Blank answers score 0, and the total never goes below 0.
- If the AI fails, the answer stays ungraded (`isCorrect: null`) and is retried later. Never mark it wrong.
- Teachers can change the mark of any answer of a completed attempt, from 0 to the question's marks (`mark-change.service.ts`; `correctGrade` keeps the marks of the criteria and the breakdown equal to the mark). Who may is decided only in `findMarkRefusal`: whoever may change the assessment's questions, but in an institute teachers only while its `teachers_can_change_marks` is on. Nobody changes the marks of their own exam. The server sends the answer as `canChangeMarks`.
- Every change is a row in `mark_changes`: who, when, the optional reason and the grade before. An answer listed there is never graded by the app again, so anything that regrades must skip it. Students see the new mark, that a teacher gave it and the reason (`toTeacherMark`), never the old mark or who changed it.

## Languages

`en` is LTR; `ur`, `ar` and `fa` are RTL. Questions, feedback, interface text and layout direction follow the language chosen for the exam.

## After submission

Once the results may be shown (see "Shared exams"), students see their score, each question with their answer, the correct answer and any grading feedback, plus rule-based (not AI) study recommendations.

Not built, so do not assume them: on-demand AI explanations, source passages in feedback.

## Physical papers

`POST /api/assessments/:id/print` returns one file: `document: "paper"` for one `version`, or `"answer_key"` for all versions, as `format` `pdf` or `docx`. It stores nothing. The student paper never contains answers.

- Questions are grouped into sections by type. `columns` (A5 always uses one) and `sectionStart` control the layout. `PageFlow` moves a question whole to the next column or page; draw through `ctx.print` and `ctx.flow`, never at fixed page positions.
- `sectionAttempts` ("Attempt any N of M", by question type) counts only N questions in the marks. It applies only when N is below the count and all marks in the section are equal; the backend (`getAttempt`) and the dialog (`getPaperFacts`) must agree.
- Each passage is a section of its own after the types, with its questions in their given order (mixed in other versions). "Attempt any N" never applies to it. A paper is not printed while a passage with questions has no text.
- A long answer gets one line for every 10 words, at most about a page, and its limit under the question. "No lines" counts for it too.
- Versions: `buildPaperVersion` orders questions and choices from the version number and the question text, never at random, so the paper, its preview and its key agree. Version 0 keeps the given order.
- Matching columns are stored aligned, so the paper shuffles column B when it is drawn and the answer key shows the printed letter.
- Word files (`utils/docx/`) share the order, wording and rules of the PDF through `buildPaperVersion` and the helpers in `utils/pdf/`. Answer sheets and watermarks are PDF only.
- `toCleanText` turns formula code into plain symbols, and DejaVu Sans prints characters the main font lacks. What still cannot be printed goes into the `X-Unprintable-Text` header; never drop text silently.
- `POST /api/assessments/:id/preview-questions/replace` writes one new question with AI. It fails rather than repeat a question or return a placeholder.
- RTL text needs the bundled fonts. PDFKit does not order right-to-left words, so `rtl-text.ts` does.
- The dialog loads the questions once and sends them with every print request, so previews never call the AI again.
- Saved papers (`physical_papers`, `/api/assessments/:id/papers`) hold answers, so reading goes through `loadAssessmentForViewing` and changing through `loadAssessmentForWriting`. The dialog saves by itself after each change. An update must name the current `revision`; an older one gets 409. A downloaded paper is locked in the dialog and changed only as a copy, because its key is already printed.
- Defaults for the next paper persist in `localStorage` under `gradewise_paper_settings`. The logo is kept only there and never saved with a paper. The browser turns the logo into a small JPEG, which is the only format the endpoint takes.
