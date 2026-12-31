import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  jsonb,
  uniqueIndex,
  index,
  pgEnum,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ────────────────────────────────────────────────────────────────────

export const roleEnum = pgEnum("role", [
  "super_admin",
  "admin",
  "instructor",
  "student",
]);

export const providerEnum = pgEnum("auth_provider", ["manual", "google"]);

/** How hard a block's questions should be. "mixed" goes from easy to hard. */
export const BLOCK_DIFFICULTIES = ["easy", "medium", "hard", "mixed"] as const;

export const questionTypeEnum = pgEnum("question_type", [
  "multiple_choice",
  "short_answer",
  "true_false",
  "matching",
  "fill_in_the_blank",
]);

export const attemptStatusEnum = pgEnum("attempt_status", [
  "pending",
  "completed",
  "abandoned",
]);

/** A question of a saved paper. It may still be unfinished. */
export interface SavedPaperQuestion {
  questionText: string;
  questionType: string;
  marks: number;
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
  correctAnswer?: string;
}

// ─── Tables ───────────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    password: text("password"),
    role: roleEnum("role").notNull().default("student"),
    verified: boolean("verified").notNull().default(false),
    verificationToken: text("verification_token"),
    provider: providerEnum("provider").notNull().default("manual"),
    uid: text("uid"),
    resetToken: text("reset_token"),
    resetTokenExpires: timestamp("reset_token_expires"),
    /** Set only while the password is one an instructor handed out. */
    temporaryPasswordExpires: timestamp("temporary_password_expires"),
    /** When the invitation to choose a first password was emailed. */
    inviteSentAt: timestamp("invite_sent_at"),
    createdBy: integer("created_by").references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    uniqueIndex("users_uid_idx").on(t.uid),
    index("users_role_idx").on(t.role),
    index("users_created_by_idx").on(t.createdBy),
    index("users_verification_token_idx").on(t.verificationToken),
    index("users_reset_token_idx").on(t.resetToken),
  ]
);

/** Per-user encrypted AI provider keys (currently Gemini only). */
export const userAiKeys = pgTable(
  "user_ai_keys",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("gemini"),
    encryptedApiKey: text("encrypted_api_key").notNull(),
    model: text("model").notNull().default("gemini-3.5-flash-lite"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_ai_keys_user_provider_idx").on(t.userId, t.provider)]
);

export const assessments = pgTable(
  "assessments",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    prompt: text("prompt"),
    externalLinks: jsonb("external_links").$type<string[]>(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isExecuted: boolean("is_executed").notNull().default(false),
    language: text("language").notNull().default("en"),
    maxAttempts: integer("max_attempts").notNull().default(1),
    /** Goes up with every edit, so that an older copy cannot replace a newer one. */
    revision: integer("revision").notNull().default(1),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("assessments_instructor_idx").on(t.instructorId)]
);

export const questionBlocks = pgTable(
  "question_blocks",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    /** The instructor's order. Blocks saved before this column existed all have 0 and follow their ids. */
    position: integer("position").notNull().default(0),
    questionType: questionTypeEnum("question_type").notNull(),
    questionCount: integer("question_count").notNull().default(5),
    durationPerQuestion: integer("duration_per_question").notNull().default(60),
    numOptions: integer("num_options").default(4),
    leftCount: integer("left_count").default(3),
    rightCount: integer("right_count").default(4),
    positiveMarks: numeric("positive_marks", { precision: 5, scale: 2 })
      .notNull()
      .default("1"),
    negativeMarks: numeric("negative_marks", { precision: 5, scale: 2 })
      .notNull()
      .default("0.25"),
    /** What the AI is told for this block only. Never shown to students. */
    instructions: text("instructions"),
    difficulty: text("difficulty", { enum: BLOCK_DIFFICULTIES }),
    /** The PDF pages the questions come from. Either end may be open. */
    pageFrom: integer("page_from"),
    pageTo: integer("page_to"),
    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("question_blocks_assessment_idx").on(t.assessmentId)]
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    enrolledAt: timestamp("enrolled_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("enrollments_unique_idx").on(t.assessmentId, t.studentId),
    index("enrollments_student_idx").on(t.studentId),
  ]
);

export const assessmentAttempts = pgTable(
  "assessment_attempts",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
    score: numeric("score", { precision: 8, scale: 2 }),
    status: attemptStatusEnum("status").notNull().default("pending"),
    language: text("language").notNull().default("en"),
    /** Why the questions could not be generated, when trying again cannot help. */
    failureCode: text("failure_code"),
    /** Taken by an instructor or admin, so left out of class figures. Stays true if their role changes. */
    isStaff: boolean("is_staff").notNull().default(false),
  },
  (t) => [
    index("attempts_assessment_idx").on(t.assessmentId),
    index("attempts_student_idx").on(t.studentId),
    index("attempts_status_idx").on(t.status),
    index("attempts_student_status_idx").on(t.studentId, t.status),
  ]
);

export const generatedQuestions = pgTable(
  "generated_questions",
  {
    id: serial("id").primaryKey(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => assessmentAttempts.id, { onDelete: "cascade" }),
    questionOrder: integer("question_order").notNull(),
    questionType: questionTypeEnum("question_type").notNull(),
    questionText: text("question_text").notNull(),
    options: jsonb("options").$type<string[]>(),
    correctAnswer: text("correct_answer").notNull(),
    /** Frozen grading rubric generated with the question (open-ended types). */
    rubricPoints: jsonb("rubric_points").$type<string[] | null>(),
    positiveMarks: numeric("positive_marks", { precision: 5, scale: 2 })
      .notNull()
      .default("1"),
    negativeMarks: numeric("negative_marks", { precision: 5, scale: 2 })
      .notNull()
      .default("0.25"),
    durationPerQuestion: integer("duration_per_question")
      .notNull()
      .default(60),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("gen_questions_attempt_idx").on(t.attemptId),
    index("gen_questions_order_idx").on(t.attemptId, t.questionOrder),
  ]
);

export type RubricCriterionStatus = "met" | "partial" | "missed";

export interface RubricCriterionResult {
  criterion: string;
  status: RubricCriterionStatus;
  comment?: string;
}

/** Frozen grading outcome for an open-ended answer, stored per student answer. */
export interface RubricBreakdown {
  awardedScore: number;
  maxScore: number;
  criteria: RubricCriterionResult[];
  feedback?: string;
}

export const studentAnswers = pgTable(
  "student_answers",
  {
    id: serial("id").primaryKey(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => assessmentAttempts.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => generatedQuestions.id, { onDelete: "cascade" }),
    studentAnswer: text("student_answer"),
    isCorrect: boolean("is_correct"),
    score: numeric("score", { precision: 5, scale: 2 }),
    rubricBreakdown: jsonb("rubric_breakdown").$type<RubricBreakdown | null>(),
    submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("student_answers_attempt_question_idx").on(t.attemptId, t.questionId),
    index("student_answers_attempt_idx").on(t.attemptId),
    index("student_answers_question_idx").on(t.questionId),
  ]
);

export const systemConfigs = pgTable(
  "system_configs",
  {
    id: serial("id").primaryKey(),
    configKey: text("config_key").notNull(),
    configValue: text("config_value"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("system_configs_key_idx").on(t.configKey)]
);

/** Blocks and instructions an instructor saved to start other assessments from. */
export const assessmentTemplates = pgTable(
  "assessment_templates",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    content: jsonb("content").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("assessment_templates_owner_name_idx").on(t.ownerId, t.name)]
);

/** The new assessment an instructor has not finished yet: one for each person. */
export const assessmentDrafts = pgTable("assessment_drafts", {
  ownerId: integer("owner_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Papers made for printing. They hold the answers, so only managers of the assessment read them. */
export const physicalPapers = pgTable(
  "physical_papers",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    language: text("language").notNull(),
    settings: jsonb("settings").$type<Record<string, unknown>>().notNull(),
    questions: jsonb("questions").$type<SavedPaperQuestion[]>().notNull(),
    /** Goes up with every change, so that an older copy cannot replace a newer one. */
    revision: integer("revision").notNull().default(1),
    downloadedAt: timestamp("downloaded_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("physical_papers_assessment_idx").on(t.assessmentId)]
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  assessments: many(assessments),
  enrollments: many(enrollments),
  attempts: many(assessmentAttempts),
  userAiKeys: many(userAiKeys),
}));

export const assessmentsRelations = relations(assessments, ({ one, many }) => ({
  instructor: one(users, {
    fields: [assessments.instructorId],
    references: [users.id],
  }),
  questionBlocks: many(questionBlocks),
  enrollments: many(enrollments),
  attempts: many(assessmentAttempts),
}));

export const enrollmentsRelations = relations(enrollments, ({ one }) => ({
  assessment: one(assessments, {
    fields: [enrollments.assessmentId],
    references: [assessments.id],
  }),
  student: one(users, {
    fields: [enrollments.studentId],
    references: [users.id],
  }),
}));

export const attemptsRelations = relations(
  assessmentAttempts,
  ({ one, many }) => ({
    assessment: one(assessments, {
      fields: [assessmentAttempts.assessmentId],
      references: [assessments.id],
    }),
    student: one(users, {
      fields: [assessmentAttempts.studentId],
      references: [users.id],
    }),
    questions: many(generatedQuestions),
    answers: many(studentAnswers),
  })
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;
export type QuestionBlock = typeof questionBlocks.$inferSelect;
export type NewQuestionBlock = typeof questionBlocks.$inferInsert;
export type Enrollment = typeof enrollments.$inferSelect;
export type AssessmentAttempt = typeof assessmentAttempts.$inferSelect;
export type NewAssessmentAttempt = typeof assessmentAttempts.$inferInsert;
export type GeneratedQuestion = typeof generatedQuestions.$inferSelect;
export type NewGeneratedQuestion = typeof generatedQuestions.$inferInsert;
export type StudentAnswer = typeof studentAnswers.$inferSelect;
export type PhysicalPaper = typeof physicalPapers.$inferSelect;
export type SystemConfig = typeof systemConfigs.$inferSelect;
