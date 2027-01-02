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
  check,
  pgEnum,
  foreignKey,
  primaryKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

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
/** What a question asks of students, from remembering to judging. The last one covers everything above it too. */
export const THINKING_LEVELS = ["knowledge", "understanding", "application", "analysis"] as const;

/** The forms a multiple choice question can have. */
export const CHOICE_STYLES = ["standard", "assertion_reason", "statements", "scenario"] as const;
export type ChoiceStyle = (typeof CHOICE_STYLES)[number];
/** What only some question types ask for. Each type names its own in `settings`. */
export interface BlockSettings {
  /** Multiple choice. */
  style?: ChoiceStyle;
  /** Matching: items in the second column that fit nothing. */
  extraItems?: number;
  /** Blanks: how many each question has. */
  blanks?: number;
  /** Blanks: students choose from the words given. */
  wordBank?: boolean;
  /** Ordering: how many items each question has. */
  items?: number;
  /** Categorizing: how many groups, and how many items in all of them together. */
  groups?: number;
  groupItems?: number;
  /** Long answers: how many words are marked. */
  wordLimit?: number;
}

/** What short and long answers can be marked on, beside criteria that a teacher names. */
export const CRITERION_KEYS = ["facts", "explanation", "terms"] as const;
export type CriterionKey = (typeof CRITERION_KEYS)[number];
/** `weight` is a percentage of the question's marks. `description` says what earns them: the AI follows it and students see it. */
export type MarkingCriterion = { weight: number; description?: string } & ({ key: CriterionKey } | { name: string });
/** How far a number may be from the right one. */
export type NumberMargin = { kind: "exact" } | { kind: "amount" | "percent"; value: number };
/** The marking setting of a block: at most one, the one its question type has (`assessments/marking.ts`). */
export interface BlockMarking {
  /** Matching: marks for each correct pair, rather than all or nothing. */
  perPair?: boolean;
  /** Blanks: the AI accepts other words with the same meaning. */
  acceptsSameMeaning?: boolean;
  /** Short and long answers. */
  criteria?: MarkingCriterion[];
  /** Multiple select, ordering and categorizing: marks for what is right, rather than all or nothing. */
  partial?: boolean;
  /** Numbers. */
  margin?: NumberMargin;
}

/** When students see the marks of long answers. */
export const LONG_ANSWER_RELEASES = ["at_once", "after_review"] as const;

/** Where the text of a passage comes from: the teacher, the linked content word for word, or the AI. */
export const PASSAGE_SOURCES = ["pasted", "excerpt", "ai"] as const;
/** A passage as students read it. */
export interface PassageText {
  title: string | null;
  text: string;
}

export const questionTypeEnum = pgEnum("question_type", [
  "multiple_choice",
  "short_answer",
  "true_false",
  "matching",
  "fill_in_the_blank",
  "multiple_select",
  "ordering",
  "categorizing",
  "numerical",
  "long_answer",
]);

export const attemptStatusEnum = pgEnum("attempt_status", [
  "pending",
  "completed",
  "abandoned",
]);

/** What a person is in one institute. It says nothing about their account's own role. */
export const instituteRoleEnum = pgEnum("institute_role", ["owner", "admin", "teacher", "student"]);

/** Which students a teacher finds: all of the institute, or those of the teacher's own classes. */
export const TEACHER_STUDENT_ACCESS = ["institute", "classes"] as const;
/** What an institute's admins may do with the assessments of its teachers. */
export const ADMIN_ASSESSMENT_ACCESS = ["edit", "view"] as const;

/** A question of a saved paper. It may still be unfinished. */
export interface SavedPaperQuestion {
  questionText: string;
  questionType: string;
  marks: number;
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
  correctAnswer?: string;
  wordLimit?: number;
  /** The position of the passage it is about. */
  passage?: number;
}

// ─── Tables ───────────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    /** Null only for students an institute registered, who sign in with its code and their roll number. */
    email: text("email"),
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
    /** The institute that registered this student, who is then nobody's private student. */
    registeredInstituteId: integer("registered_institute_id").references((): AnyPgColumn => institutes.id, {
      onDelete: "set null",
    }),
    /** Since when the account is stopped: it cannot sign in, and everything it made stays. */
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
    /** When the personal data was removed on request. The row stays, so that past results keep their place. */
    erasedAt: timestamp("erased_at", { withTimezone: true }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    uniqueIndex("users_uid_idx").on(t.uid),
    uniqueIndex("users_one_super_admin_idx").on(t.role).where(sql`${t.role} = 'super_admin'`),
    check(
      "users_email_or_student",
      sql`${t.email} is not null or ${t.role} = 'student' or ${t.erasedAt} is not null`
    ),
    check("users_erased_are_stopped", sql`${t.erasedAt} is null or ${t.stoppedAt} is not null`),
    index("users_role_idx").on(t.role),
    index("users_created_by_idx").on(t.createdBy),
    index("users_verification_token_idx").on(t.verificationToken),
    index("users_reset_token_idx").on(t.resetToken),
  ]
);

export const ACTIVITY_ACTIONS = [
  "user_created",
  "role_changed",
  "user_stopped",
  "user_started",
  "user_erased",
  "super_admin_handed_over",
  "ai_keys_added",
  "ai_key_removed",
  "ai_model_changed",
  "ai_settings_changed",
  "ai_key_policy_changed",
  "email_account_saved",
  "email_account_removed",
  "settings_saved",
  "settings_reset",
  "institute_created",
  "institute_deleted",
] as const;

/** What site admins did. Rows are only ever added, except that erasing a person also removes their name here. */
export const activityLog = pgTable(
  "activity_log",
  {
    id: serial("id").primaryKey(),
    action: text("action", { enum: ACTIVITY_ACTIONS }).notNull(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    /** Names are kept as they were at that time. */
    actorName: text("actor_name").notNull(),
    targetId: integer("target_id").references(() => users.id, { onDelete: "set null" }),
    targetName: text("target_name"),
    /** Never a key, a password or a person's name. */
    details: jsonb("details").$type<Record<string, string | number>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activity_log_actor_idx").on(t.actorId),
    index("activity_log_target_idx").on(t.targetId),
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

/** A school or academy. Its settings are switches its owner and admins control. */
export const institutes = pgTable(
  "institutes",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    /** Short and permanent, such as "CITY". */
    code: text("code").notNull(),
    teacherStudentAccess: text("teacher_student_access", { enum: TEACHER_STUDENT_ACCESS })
      .notNull()
      .default("institute"),
    /** Whether teachers may create assessments themselves. */
    teachersCanCreate: boolean("teachers_can_create").notNull().default(true),
    /** Whether teachers may change the marks of answers in the assessments they teach. */
    teachersCanChangeMarks: boolean("teachers_can_change_marks").notNull().default(true),
    adminAssessmentAccess: text("admin_assessment_access", { enum: ADMIN_ASSESSMENT_ACCESS })
      .notNull()
      .default("edit"),
    /** Whether teachers may enroll the institute's students in their private assessments. */
    allowsPrivateUse: boolean("allows_private_use").notNull().default(false),
    /** Whether an exam still running at its closing time ends there. If not, whoever started keeps the full time. */
    endsAtClose: boolean("ends_at_close").notNull().default(true),
    /** Whether teachers may mark differently from the institute's marking sets. */
    teachersCanChangeMarking: boolean("teachers_can_change_marking").notNull().default(true),
    createdBy: integer("created_by").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("institutes_code_idx").on(t.code)]
);

/** The staff and students of an institute. Those who leave stay listed with `left_at`, so that past results keep their place. */
export const instituteMembers = pgTable(
  "institute_members",
  {
    id: serial("id").primaryKey(),
    instituteId: integer("institute_id")
      .notNull()
      .references(() => institutes.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: instituteRoleEnum("role").notNull(),
    rollNumber: text("roll_number"),
    joinedAt: timestamp("joined_at").notNull().defaultNow(),
    leftAt: timestamp("left_at"),
  },
  (t) => [
    uniqueIndex("institute_members_unique_idx").on(t.instituteId, t.userId),
    uniqueIndex("institute_members_roll_number_idx").on(t.instituteId, t.rollNumber),
    index("institute_members_user_idx").on(t.userId),
  ]
);

/** A class of one school year, such as 9-A of 2026-27. */
export const instituteClasses = pgTable(
  "institute_classes",
  {
    id: serial("id").primaryKey(),
    instituteId: integer("institute_id")
      .notNull()
      .references(() => institutes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    schoolYear: text("school_year").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("institute_classes_unique_idx").on(t.instituteId, t.schoolYear, t.name)]
);

/** The teachers and students of a class. Which they are is their role in the institute. */
export const classMembers = pgTable(
  "class_members",
  {
    id: serial("id").primaryKey(),
    classId: integer("class_id")
      .notNull()
      .references(() => instituteClasses.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("class_members_unique_idx").on(t.classId, t.userId),
    index("class_members_user_idx").on(t.userId),
  ]
);

/** Staff who were asked to join and have not accepted yet. */
export const instituteInvitations = pgTable(
  "institute_invitations",
  {
    id: serial("id").primaryKey(),
    instituteId: integer("institute_id")
      .notNull()
      .references(() => institutes.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    role: instituteRoleEnum("role").notNull(),
    /** Only the hash is kept. It is set when the email is sent. */
    tokenHash: text("token_hash"),
    expiresAt: timestamp("expires_at"),
    sentAt: timestamp("sent_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("institute_invitations_unique_idx").on(t.instituteId, t.email),
    uniqueIndex("institute_invitations_token_idx").on(t.tokenHash),
  ]
);

/** The encrypted AI key that pays for an institute's exams. */
export const instituteAiKeys = pgTable("institute_ai_keys", {
  instituteId: integer("institute_id")
    .primaryKey()
    .references(() => institutes.id, { onDelete: "cascade" }),
  encryptedApiKey: text("encrypted_api_key").notNull(),
  model: text("model").notNull(),
  /** Why the last request failed. Cleared by the next one that works. */
  problem: text("problem"),
  problemAt: timestamp("problem_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** "at_once": students see their results as they finish. "manual": when someone releases them. */
export const EXAM_RELEASE_MODES = ["at_once", "manual"] as const;

/** One exam made of several assessments, its subjects, with one result. */
export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    /** Null for a teacher's private exam. */
    instituteId: integer("institute_id").references(() => institutes.id, { onDelete: "cascade" }),
    /** The teacher whose own assessments it combines. Null when the institute runs it and assigns the subjects. */
    ownerId: integer("owner_id").references(() => users.id, { onDelete: "cascade" }),
    releaseMode: text("release_mode", { enum: EXAM_RELEASE_MODES }).notNull().default("manual"),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("exams_institute_idx").on(t.instituteId),
    index("exams_owner_idx").on(t.ownerId),
    check("exams_belong_to_someone", sql`${t.instituteId} is not null or ${t.ownerId} is not null`),
  ]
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
    /** The institute it belongs to, or null for the instructor's private work. */
    instituteId: integer("institute_id").references(() => institutes.id, { onDelete: "restrict" }),
    /** The exam it is a subject of. */
    examId: integer("exam_id").references(() => exams.id, { onDelete: "set null" }),
    examPosition: integer("exam_position").notNull().default(0),
    /** The percentage a student needs in this subject. */
    passPercent: integer("pass_percent"),
    /** Given to its teacher by the institute: they write the questions, and managers do the rest. */
    isAssigned: boolean("is_assigned").notNull().default(false),
    /** False for a subject whose teacher has not saved any questions yet. Nobody can start it. */
    isReady: boolean("is_ready").notNull().default(true),
    isExecuted: boolean("is_executed").notNull().default(false),
    language: text("language").notNull().default("en"),
    maxAttempts: integer("max_attempts").notNull().default(1),
    /** Students can start from here on. Null means at any time. */
    opensAt: timestamp("opens_at", { withTimezone: true }),
    /** The last moment to start. Null means never. */
    closesAt: timestamp("closes_at", { withTimezone: true }),
    /** For private assessments only: an institute's own `ends_at_close` decides for its assessments. */
    endsAtClose: boolean("ends_at_close").notNull().default(true),
    /** Whether students see the marks of long answers at once, or only after the teacher has looked at them. */
    longAnswerRelease: text("long_answer_release", { enum: LONG_ANSWER_RELEASES }).notNull().default("at_once"),
    /** Goes up with every edit, so that an older copy cannot replace a newer one. */
    revision: integer("revision").notNull().default(1),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("assessments_instructor_idx").on(t.instructorId),
    index("assessments_institute_idx").on(t.instituteId),
    index("assessments_opens_at_idx").on(t.opensAt),
    index("assessments_exam_idx").on(t.examId),
    check("assessments_closes_after_opening", sql`${t.closesAt} > ${t.opensAt}`),
  ]
);

/** Marking rules saved under a name, of one person or of one institute. Blocks keep their own copy of what they use. */
export const markingSets = pgTable(
  "marking_sets",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").references(() => users.id, { onDelete: "cascade" }),
    instituteId: integer("institute_id").references(() => institutes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    questionType: questionTypeEnum("question_type").notNull(),
    positiveMarks: numeric("positive_marks", { precision: 5, scale: 2 }).notNull(),
    negativeMarks: numeric("negative_marks", { precision: 5, scale: 2 }).notNull(),
    marking: jsonb("marking").$type<BlockMarking>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("marking_sets_owner_name_idx").on(t.ownerId, t.questionType, t.name),
    uniqueIndex("marking_sets_institute_name_idx").on(t.instituteId, t.questionType, t.name),
    check("marking_sets_one_owner", sql`num_nonnulls(${t.ownerId}, ${t.instituteId}) = 1`),
  ]
);

/**
 * Texts that several question blocks are about. A passage is known by its place among those of its
 * assessment, so that copies, templates, prepared exams and papers can carry it without any ids.
 */
export const passages = pgTable(
  "passages",
  {
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    /** From 0. */
    position: integer("position").notNull(),
    source: text("source", { enum: PASSAGE_SOURCES }).notNull(),
    title: text("title"),
    /** Only a pasted one has its text here. The others are chosen or written for each exam. */
    text: text("text"),
    /** What the AI is asked to write. Never shown to students. */
    instructions: text("instructions"),
    /** The PDF pages it is taken from. Either end may be open. */
    pageFrom: integer("page_from"),
    pageTo: integer("page_to"),
    /** About how many words it should have, unless it is pasted. */
    length: integer("length"),
  },
  (t) => [primaryKey({ columns: [t.assessmentId, t.position] })]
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
    /** The position of the passage its questions are about. Null for a block of its own. */
    passage: integer("passage"),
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
    /** Null means the rules from before teachers could choose. */
    marking: jsonb("marking").$type<BlockMarking>(),
    /** The set the marking was taken from. The set may have changed since. */
    markingSetId: integer("marking_set_id").references(() => markingSets.id, { onDelete: "set null" }),
    /** What the AI is told for this block only. Never shown to students. */
    instructions: text("instructions"),
    difficulty: text("difficulty", { enum: BLOCK_DIFFICULTIES }),
    thinkingLevel: text("thinking_level", { enum: THINKING_LEVELS }),
    /** Null, as in older blocks, means a plain question of its type. */
    settings: jsonb("settings").$type<BlockSettings>(),
    /** The PDF pages the questions come from. Either end may be open. */
    pageFrom: integer("page_from"),
    pageTo: integer("page_to"),
    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("question_blocks_assessment_idx").on(t.assessmentId),
    foreignKey({
      name: "question_blocks_passage_fk",
      columns: [t.assessmentId, t.passage],
      foreignColumns: [passages.assessmentId, passages.position],
    }).onDelete("cascade"),
  ]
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
    /** The student's class at that time, so that its figures stay right after the student moves on. */
    classId: integer("class_id").references(() => instituteClasses.id, { onDelete: "set null" }),
    enrolledAt: timestamp("enrolled_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("enrollments_unique_idx").on(t.assessmentId, t.studentId),
    index("enrollments_student_idx").on(t.studentId),
    index("enrollments_class_idx").on(t.classId),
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
    /** The closing time that applied at the start, if it ends the exam. A later change can only give more time. */
    closesAt: timestamp("closes_at", { withTimezone: true }),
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

/** A question as the AI wrote it, before it belongs to an attempt. */
export type WrittenQuestion = Pick<
  NewGeneratedQuestion,
  | "questionOrder" | "questionType" | "questionText" | "options" | "correctAnswer" | "rubricPoints"
  | "positiveMarks" | "negativeMarks" | "marking" | "durationPerQuestion" | "wordLimit" | "passage"
>;

/** `waiting` and `reading` become `ready` or `failed` in the background. */
export const SOURCE_STATUSES = ["waiting", "reading", "ready", "failed"] as const;
/** Why a part of a source is left out. "rules" are the program's own, the others are what the AI check says. */
export const DROP_REASONS = ["rules", "menu", "advert", "legal", "references", "greeting", "not_lesson"] as const;
export type DropReason = (typeof DROP_REASONS)[number];

export interface SourcePart {
  /** Its place in the source. The instructor's choices name it. */
  id: number;
  /** From 1. 0 in sources without pages. */
  page: number;
  text: string;
  dropped?: DropReason;
}

/** The text of a source, in the parts that an instructor can leave out or bring back. */
export interface StoredSource {
  parts: SourcePart[];
  /** The text of each page before the cleaning, which tells most about a book. Missing in sources without pages. */
  pages?: string[];
  unreadPages?: number[];
  unreadReason?: string;
  /** The AI check wanted to leave out nearly everything, so nothing was left out. */
  isDoubtful?: boolean;
}

/** What was read from each link of an assessment, kept until the link or the assessment is removed. */
export const assessmentSources = pgTable(
  "assessment_sources",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    status: text("status", { enum: SOURCE_STATUSES }).notNull().default("waiting"),
    /** One of `SOURCE_KINDS`, once it is known. */
    kind: text("kind"),
    name: text("name"),
    /** In percent, while it is being read. */
    progress: integer("progress").notNull().default(0),
    /** The code of what went wrong, which `describeFailure` explains. */
    failure: text("failure"),
    /** The length of a recording. */
    minutes: integer("minutes"),
    /** Goes up each time the instructor has it read again. */
    readCount: integer("read_count").notNull().default(0),
    /** How often this reading was begun. A file that stops the program every time is given up. */
    tries: integer("tries").notNull().default(0),
    content: jsonb("content").$type<StoredSource>(),
    /** What the instructor decided about parts, by their id. */
    choices: jsonb("choices").$type<Record<string, "keep" | "drop">>().notNull().default({}),
    /** Changes with the text that questions are written from. */
    textHash: text("text_hash"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Addresses can be longer than an index allows.
    uniqueIndex("assessment_sources_assessment_url_idx").on(t.assessmentId, sql`md5(${t.url})`),
    index("assessment_sources_status_idx").on(t.status),
  ]
);
export type AssessmentSource = typeof assessmentSources.$inferSelect;

/** Exams written before they open, one per student, so that a whole class can start in the same minute. */
export const preparedExams = pgTable(
  "prepared_exams",
  {
    id: serial("id").primaryKey(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** What it was written from (`getExamFingerprint`). When that has changed, the exam is not used. */
    fingerprint: text("fingerprint").notNull(),
    language: text("language").notNull(),
    /** Holds the answers too, so it is never sent anywhere. */
    questions: jsonb("questions").$type<WrittenQuestion[]>().notNull(),
    /** What its questions are about, by position. */
    passages: jsonb("passages").$type<PassageText[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("prepared_exams_assessment_student_idx").on(t.assessmentId, t.studentId),
    index("prepared_exams_student_idx").on(t.studentId),
  ]
);

/** The passages of one student's exam, kept so that they can be read again with the results. */
export const generatedPassages = pgTable(
  "generated_passages",
  {
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => assessmentAttempts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title"),
    text: text("text").notNull(),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.position] })]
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
    /** The block's marking rules when the exam was written, so that later edits never change it. */
    marking: jsonb("marking").$type<BlockMarking>(),
    durationPerQuestion: integer("duration_per_question")
      .notNull()
      .default(60),
    /** How many words of the answer are marked. Only long answers have a limit. */
    wordLimit: integer("word_limit"),
    /** The position of the passage it is about, in the same attempt. */
    passage: integer("passage"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("gen_questions_attempt_idx").on(t.attemptId),
    index("gen_questions_order_idx").on(t.attemptId, t.questionOrder),
    foreignKey({
      name: "generated_questions_passage_fk",
      columns: [t.attemptId, t.passage],
      foreignColumns: [generatedPassages.attemptId, generatedPassages.position],
    }).onDelete("cascade"),
  ]
);

export type RubricCriterionStatus = "met" | "partial" | "missed";

export interface RubricCriterionResult {
  criterion: string;
  status: RubricCriterionStatus;
  comment?: string;
  /** Set for a built-in criterion, so that it can be shown in any language. */
  key?: CriterionKey;
  /** What the teacher wrote about the criterion. */
  description?: string;
  marks?: number;
  maxMarks?: number;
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
    /** The AI was not sure of its mark for this long answer. Only for teachers. */
    needsReview: boolean("needs_review").notNull().default(false),
    /** When a person confirmed or changed the mark, and who. */
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("student_answers_attempt_question_idx").on(t.attemptId, t.questionId),
    index("student_answers_attempt_idx").on(t.attemptId),
    index("student_answers_question_idx").on(t.questionId),
  ]
);

/** Every mark that a person changed. An answer listed here is never graded by the app again. */
export const markChanges = pgTable(
  "mark_changes",
  {
    id: serial("id").primaryKey(),
    answerId: integer("answer_id")
      .notNull()
      .references(() => studentAnswers.id, { onDelete: "cascade" }),
    changedBy: integer("changed_by").references(() => users.id, { onDelete: "set null" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    score: numeric("score", { precision: 5, scale: 2 }).notNull(),
    /** Shown to the student. */
    reason: text("reason"),
    /** The grade before this change. Null while it awaited grading, and when nothing was handed in. */
    previousScore: numeric("previous_score", { precision: 5, scale: 2 }),
    previousIsCorrect: boolean("previous_is_correct"),
    previousBreakdown: jsonb("previous_breakdown").$type<RubricBreakdown | null>(),
  },
  (t) => [index("mark_changes_answer_idx").on(t.answerId)]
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
    /** What some of its questions are about, by position. */
    passages: jsonb("passages").$type<PassageText[]>().notNull().default([]),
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
export type Institute = typeof institutes.$inferSelect;
export type InstituteMember = typeof instituteMembers.$inferSelect;
export type InstituteRole = InstituteMember["role"];
export type Exam = typeof exams.$inferSelect;
export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;
export type MarkingSet = typeof markingSets.$inferSelect;
export type Passage = typeof passages.$inferSelect;
export type NewPassage = typeof passages.$inferInsert;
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
