---
description: "Complete GradeWise AI domain model — roles, capabilities, assessment system, question blocks, multilingual support, XAI feedback, physical paper generation, and business rules."
globs: "**/*"
glob: "**/*"
alwaysApply: true
trigger: always_on
---

# GradeWise AI — Domain Model & Business Rules

## Platform Identity
- **Full name**: Grade Wise AI (Intelligent Assessment Platform)
- **Core purpose**: Fully automate the educational assessment lifecycle — question generation, evaluation, and explainable feedback.
- **AI engine**: Google Gemini, OpenAI (ChatGPT), Anthropic Claude, Groq, Mistral, DeepSeek — configured per-purpose (PDF extraction / text generation).
- **Access model**: Secure, dedicated portals per role; single unified sign-in portal for all users.

---

## RBAC — Role Hierarchy

Roles (highest → lowest authority): `super_admin` → `admin` → `instructor` → `student`

### Super Admin (`super_admin`)
- Manages all users including admins.
- Configures AI provider API keys via `/super-admin/api-config` (per purpose: `pdf` / `text`).
- Owns `/super-admin/dashboard` (user management) and `/super-admin/api-config` (API key management).
- Only role that can add/remove API keys and change AI models per provider.

### Admin (`admin`)
- Registers new Instructors and Students (individually or bulk upload).
- Views and manages all user profiles; can modify roles (e.g. promote Student → Instructor).
- Monitors system-wide KPIs, analytics, and API cost dashboard.
- Performs audits: user activity, student performance, assessment history.
- Defines new custom question types to extend the platform.
- Cannot change their own role.

### Instructor (`instructor`)
- Registers student accounts; enrolls students into specific assessments.
- Uploads course resources (PDF, DOCX, TXT, video URLs, webpage URLs) — system extracts and stores their text for AI analysis.
- Creates assessments by combining resources + Question Blocks with AI generation rules.
- Manages enrolled students for each assessment.
- Cannot change their own role.
- Accessible routes also available to `admin` and `super_admin`.

### Student (`student`)
- Takes unique, timed assessments generated in real-time by the AI.
- Selects preferred language (English / Urdu / Arabic / Persian) — triggers full UI translation + LTR/RTL layout switch.
- Reviews detailed XAI feedback and personalized study guide after submission.
- Accesses complete history of past assessments.
- Cannot change their own role.

---

## Assessment System

### Question Block Types
Each assessment is composed of one or more typed blocks. Every block is fully configurable:

| Type | Type-Specific Parameters |
|------|--------------------------|
| **MCQ** (Multiple Choice) | Number of choices (default: 4) |
| **Short Answer** | — |
| **Fill in the Blank** | `correct_answer` = the missing word/phrase (exact match) |
| **True / False** | — |
| **Matching** | Left-side option count (default: 3), Right-side option count (default: 4) |

**Common parameters for every block:**
- Number of questions (default: 5)
- Duration per question in seconds (default: 60s)
- Positive marks (default: +1)
- Negative marks (default: −0.25)

### Assessment Creation Flow (Instructor)
1. Add public resource links (Google Drive PDFs shared as “Anyone with the link” or web pages) or write high-level AI directives.
2. Name the assessment + select assessment language (English, Urdu, Arabic, Persian) + write high-level AI directives (e.g. "Focus on conceptual understanding").
3. Add Question Blocks — one or more, each with its own type and parameters.
4. Submit → backend constructs the AI prompt and stores it.

### Assessment Lifecycle & Business Rules
- **Edit / Delete**: only allowed if **no student has started an attempt** yet (`is_executed === false`). If attempted, the backend throws a 400 Bad Request to guarantee grade and audit integrity.
- **Assessment Cloning ("Clone & Version")**: Instructors can clone an existing assessment via `POST /api/assessments/:id/clone`. The backend creates a deep copy in a single database transaction (`db.transaction`), duplicating the title (prefixed with "Clone of "), description, instructions, language, and all associated Question Blocks, resetting `is_executed: false`.
- **Locked Edit Guard**: When navigating to edit an executed assessment (`/instructor/assessments/[id]/edit`), the UI renders a prominent warning banner explaining the assessment is locked due to student attempts, disables form inputs, and provides direct CTAs to "Clone Assessment" or "View Analytics".
- **View Prompt**: show the AI prompt constructed from resources + block config, respecting language directionality (`dir="rtl"` for Urdu, Arabic, Persian).
- **Preview as Student**: instructor runs a live demo of the assessment experience with matching multilingual layout.
- **Manage Enrollment**: add or remove students after creation.
- **Assessment Action Suite & Multi-Mode Presentation**:
  - `AssessmentActionButtons` provides a unified action set across all dashboard lists and management views:
    - Edit (guarded by `is_executed === false`)
    - Clone & Version (`POST /api/assessments/:id/clone`)
    - Preview as Student (live interactive demo)
    - View Analytics & Results
    - Manage Enrollment (student roster)
    - Generate Physical Paper (customizable typography modal)
    - Delete (guarded by `is_executed === false`, with modal confirmation)
  - Display modes: `chips` (compact action chips for data tables) and `grid` (full-width stacked buttons for mobile card lists).
- **Answer Evaluation & Scoring Engine**:
  - Multiple Choice, Short Answer, Fill in Blank: exact match after case-insensitive trimming.
  - Matching: JSON parsed into normalized key-value pairs (supports array of tuples, array of single-key objects, or key-value map). Evaluated symmetrically regardless of order.
  - True / False: supports multilingual synonyms:
    - True: `true`, `yes`, `correct`, `right`, `ا` (alif).
    - False: `false`, `no`, `incorrect`, `wrong`, `ب` (baa).
  - Negative marking: applied only if student provided an incorrect non-empty answer; skipped answers receive 0.

### Async Question Generation (infrastructure)

When `USE_ASYNC_JOBS=true` and Redis is available:

1. Student calls **start** → backend creates attempt, enqueues BullMQ job, returns `{ status: "generating" }`.
2. Worker generates questions via `modules/student-assessments/generation.ts`.
3. Frontend polls **`GET /api/taking/assessments/:assessmentId/attempts/:attemptId/status`** until `{ status: "ready" }`.
4. Without async mode, generation runs synchronously in the start request (legacy behavior).

### Session & Auth (platform)

- All roles authenticate via **httpOnly cookie** (`gradewise_token`) — not JWT in browser storage.
- Google sign-in: frontend sends Firebase **idToken**; backend verifies before creating session.
- Protected frontend routes: Next.js `proxy.js` + `ProtectedRoute` + `GET /api/auth/me`.

---

## Physical Paper Generation

Triggered from the assessment's action menu. A modal collects:

| Field | Notes |
|-------|-------|
| Institute Name | Text input |
| Teacher Name | Text input |
| Subject Name | Text input |
| Paper Date | Date input |
| Paper Time | Time input |
| Paper Duration | Text / duration input |
| Total Marks | Number |
| Notes / Instructions | Textarea |
| Page Size | Dropdown: A4 / A5 / Letter |
| Font Size | User-configurable (header size, question size, option size) — persisted in `localStorage` |
| Output Format | PDF or DOCX (user selects) |

**Format rules for generated paper:**
- Questions: **bold**
- Answer options: normal weight
- Header (institute/teacher/subject/date): larger font, user-adjustable
- Answer key printed separately or appended as a final page
- Settings persistence: font sizes saved to `gradewise_paper_settings` to streamline recurring paper generation.

---

## Multilingual & RTL Support

Student assessment interface supports four languages:

| Language | Direction |
|----------|-----------|
| English  | LTR |
| Urdu     | RTL |
| Arabic   | RTL |
| Persian (Farsi) | RTL |

**Implementation rules:**
- Language selection appears before the assessment begins.
- Switching language triggers full UI translation AND layout direction change (`dir="rtl"` / `dir="ltr"`).
- **CSS Logical Alignment**: Text displays and inputs must strictly use CSS logical properties (`text-start` / `text-end`, `ms-*`, `me-*`, `ps-*`, `pe-*`) with `dir={isRtl ? 'rtl' : 'ltr'}` to automatically mirror alignment without physical `text-left` or `text-right` classes.
- AI generates questions in the selected language.
- All static UI strings (buttons, labels, instructions) must also switch language — use `src/utils/translations.js` (`getTranslation`, `getExamTranslation`).
- `ExamLayout` wrapper and instructor assessment preview/prompt components (`PromptTab`, `QuestionCard`) must support the `dir` attribute dynamically based on the selected language.
- Pure semantic border tokens (`border-border`) used throughout; hardcoded grayscale borders (`border-slate-600`) are strictly forbidden.

---

## Resource Links (Instructor)

- No file uploads and no stored files: instructors attach public links only.
- Supported links: Google Drive PDFs shared as “Anyone with the link” and public web pages.
- Links are stored on the assessment (`assessments.external_links`) and fetched/processed at generation time.
- Legacy assessments may still have rows in `resources` / `resource_chunks` / `assessment_resources`; these remain readable for compatibility and are no longer editable from the UI.

---

## XAI Feedback System (Student Post-Submission)

After an assessment is submitted, the student receives:
1. **Score summary** — total marks earned.
2. **Per-question review**: original question, student's submitted answer, correct answer.
3. **Contextual justification snippet** — passage from the source material supporting the correct answer.
4. **On-demand AI explanation** — student can request a deeper explanation for any misunderstood concept.
5. **Personalized Study Guide** — AI-generated plan targeting the student's weak areas.

All feedback is delivered in the language the student selected for the assessment.

---

## AI Provider Configuration (Super Admin)

Managed at `/super-admin/api-config`:
- **Providers**: `gemini`, `groq`, `openai`, `claude`, `mistral`, `deepseek`
- **Purposes**: `pdf` (PDF text extraction) · `text` (question generation, evaluation, feedback)
- Multiple keys per provider/purpose → load-balanced automatically
- Keys stored encrypted in DB — never shown after save
- Model selectable per provider per purpose (e.g. `gemini-3.5-flash-lite` for PDF, `gpt-4o` for text)

---

## Platform-Level Features

- **Password Policy**: Registration and password changes enforce 5-point criteria (8+ characters, uppercase, lowercase, number, special character) with real-time UI indicator (`PasswordRequirements`) and confirm-password match feedback
- **Feedback form** (user-submitted): Rating · Suggestion · Problem faced
- **Captcha** required at signup to prevent bot registration
- **Resource alphabet count check** (backend validation on uploaded text resources)
- **Bulk user registration** — admin uploads a file to register multiple users at once
- **Super admin security hardening** — additional authentication guards on super admin routes

---

## Architecture Principles

- **SOLID + SRP**: every module/controller/component has one responsibility.
- **Mobile-first responsive**: all pages must work on mobile before scaling up.
- **Role-gate every route**: `ProtectedRoute` with `requiredRole` on every protected page.
- No business logic inside React components — extract to `src/utils/` or `src/hooks/` (frontend) or `src/modules/*/`.service.ts` (backend).
