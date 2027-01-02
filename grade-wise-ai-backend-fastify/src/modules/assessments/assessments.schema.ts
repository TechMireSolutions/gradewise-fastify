import { z } from "zod";
import { LANGUAGE_CODES } from "../../constants/languages.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import {
  BLOCK_DIFFICULTIES,
  CHOICE_STYLES,
  LONG_ANSWER_RELEASES,
  THINKING_LEVELS,
  questionTypeEnum,
  type BlockMarking,
  type BlockSettings,
} from "../../db/schema.js";
import { hasTwoDecimals, IdParamSchema } from "../../schemas/common.js";
import { MarkingSchema, markingFitsType } from "./marking.js";
import { findQuestionType, maxSecondsOf } from "./question-types/index.js";
import { checkPassages, MAX_BLOCKS, PageNumberSchema, PaperPassagesSchema, PassagePositionSchema, PassagesSchema, PassageTextSchema } from "./passages.schema.js";

const MAX_BLOCK_INSTRUCTIONS = 1000;
const MIN_WORD_LIMIT = 50;
export const MAX_WORD_LIMIT = 3000;

/** Every type's settings. `settingsFitType` tells which of them a block may have. */
const BlockSettingsSchema = z.strictObject({
  style: z.enum(CHOICE_STYLES).optional(),
  extraItems: z.number().int().min(0).max(3).optional(),
  blanks: z.number().int().min(1).max(10).optional(),
  wordBank: z.boolean().optional(),
  items: z.number().int().min(3).max(8).optional(),
  groups: z.number().int().min(2).max(5).optional(),
  groupItems: z.number().int().min(6).max(12).optional(),
  wordLimit: z.number().int().min(MIN_WORD_LIMIT).max(MAX_WORD_LIMIT).optional(),
});

function settingsFitType(settings: BlockSettings | null | undefined, questionType: string): boolean {
  const allowed: readonly string[] = findQuestionType(questionType)?.settings ?? [];
  return Object.keys(settings ?? {}).every((key) => allowed.includes(key));
}

/** The marking of a block, which a marking set keeps too. */
export const markingFields = {
  positiveMarks: z.coerce
    .number()
    .transform((val) => Math.abs(val))
    .refine((val) => val >= 0.01, "Marks must be at least 0.01")
    .refine(hasTwoDecimals, "Marks can have at most two decimals")
    .refine((val) => val <= 100, "Positive marks cannot exceed 100")
    .default(QUESTION_BLOCK_DEFAULTS.positiveMarks),
  negativeMarks: z.coerce
    .number()
    .refine((val) => Math.abs(val) <= 100, "Negative marks deduction cannot exceed 100")
    .refine(hasTwoDecimals, "Negative marks can have at most two decimals")
    .default(QUESTION_BLOCK_DEFAULTS.negativeMarks),
  marking: MarkingSchema.nullish(),
};

/** What the marking fields must be together. */
export function checkMarking(
  data: { questionType: string; positiveMarks: number; negativeMarks: number; marking?: BlockMarking | null },
  ctx: z.RefinementCtx
): void {
  if (Math.abs(data.negativeMarks) > data.positiveMarks) {
    ctx.addIssue({
      code: "custom",
      message: "Negative marks deduction cannot exceed positive marks per question (total number)",
      path: ["negativeMarks"],
    });
  }
  if (!markingFitsType(data.marking, data.questionType)) {
    ctx.addIssue({ code: "custom", message: "This question type has no such marking rule", path: ["marking"] });
  }
}

export const QuestionBlockSchema = z
  .object({
    questionType: z.enum(questionTypeEnum.enumValues),
    questionCount: z.coerce.number().int().min(1).max(50).default(QUESTION_BLOCK_DEFAULTS.questionCount),
    durationPerQuestion: z.coerce.number().int().min(30).default(QUESTION_BLOCK_DEFAULTS.durationPerQuestion),
    numOptions: z.coerce.number().int().min(2).max(6).optional().default(QUESTION_BLOCK_DEFAULTS.numOptions),
    leftCount: z.coerce.number().int().min(2).max(10).optional().default(QUESTION_BLOCK_DEFAULTS.leftCount),
    rightCount: z.coerce.number().int().min(2).max(10).optional().default(QUESTION_BLOCK_DEFAULTS.rightCount),
    /** The block this one replaces, when editing. */
    id: z.number().int().positive().optional(),
    ...markingFields,
    /** The set the marking was taken from. Saved only if it is one they may use. */
    markingSetId: z.number().int().positive().nullish(),
    instructions: z
      .string()
      .trim()
      .max(MAX_BLOCK_INSTRUCTIONS, `A block's instructions cannot exceed ${MAX_BLOCK_INSTRUCTIONS} characters`)
      .nullish()
      .transform((text) => text || null),
    difficulty: z.enum(BLOCK_DIFFICULTIES).nullish(),
    thinkingLevel: z.enum(THINKING_LEVELS).nullish(),
    settings: BlockSettingsSchema.nullish(),
    /** The place of the passage it is about among `passages`. */
    passage: PassagePositionSchema,
    pageFrom: PageNumberSchema,
    pageTo: PageNumberSchema,
  })
  .superRefine(checkMarking)
  .refine(({ settings, questionType }) => settingsFitType(settings, questionType), {
    message: "This question type has no such setting",
    path: ["settings"],
  })
  .refine(({ durationPerQuestion, questionType }) => durationPerQuestion <= maxSecondsOf(questionType), {
    message: "This is more time than one question of this type can have",
    path: ["durationPerQuestion"],
  })
  .refine(({ numOptions, questionType }) => numOptions >= (findQuestionType(questionType)?.minOptions ?? 0), {
    message: "This question type needs more options",
    path: ["numOptions"],
  })
  .refine(({ pageFrom, pageTo }) => !pageFrom || !pageTo || pageFrom <= pageTo, {
    message: "The first page cannot come after the last page",
    path: ["pageTo"],
  });

const TitleSchema = z.string().trim().min(1).max(255);

const MAX_SOURCE_LINKS = 10;
const SourceLinkSchema = z
  .string()
  .trim()
  .url("This is not a complete web address")
  .regex(/^https?:\/\//i, "Links must start with http:// or https://");
const SourceLinksSchema = z
  .array(SourceLinkSchema)
  .max(MAX_SOURCE_LINKS, `An assessment can have at most ${MAX_SOURCE_LINKS} links`)
  .transform((links) => [...new Set(links)]);

export const SourceParamSchema = IdParamSchema.extend({ sourceId: z.coerce.number().int().positive() });

export const SourcePartsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  show: z.enum(["all", "used", "left_out"]).default("all"),
});

export const SourceChoicesSchema = z.object({
  partIds: z.array(z.number().int().min(0)).min(1).max(5_000),
  use: z.boolean(),
});

export const CheckLinkSchema = z.object({ url: z.string().trim().min(1).max(2_000) });

const AssessmentLanguageSchema = z.enum(LANGUAGE_CODES).default("en");

const MaxAttemptsSchema = z.coerce
  .number()
  .int("Number of attempts must be a whole number")
  .min(1, "Number of attempts must be at least 1")
  .max(20, "Number of attempts cannot exceed 20");

export const ExamTimeSchema = z.iso
  .datetime({ offset: true, message: "Send the time with its time zone" })
  .transform((text) => new Date(text))
  .nullable();

/** When students can take it. Null means that there is no limit. */
const examWindowFields = {
  opensAt: ExamTimeSchema.optional(),
  closesAt: ExamTimeSchema.optional(),
  /** Counts only for private assessments. An institute decides this for its own. */
  endsAtClose: z.boolean().optional(),
};

/** When students see the marks of long answers. */
const LongAnswerReleaseSchema = z.enum(LONG_ANSWER_RELEASES).optional();

const QuestionBlocksSchema = z.array(QuestionBlockSchema).min(1).max(MAX_BLOCKS, `An assessment can have at most ${MAX_BLOCKS} question blocks`);

export const assessmentFields = {
  title: TitleSchema,
  prompt: z.string().max(5000).optional(),
  externalLinks: SourceLinksSchema.optional().default([]),
  questionBlocks: QuestionBlocksSchema,
  passages: PassagesSchema.optional().default([]),
  language: AssessmentLanguageSchema,
  maxAttempts: MaxAttemptsSchema.default(1),
  ...examWindowFields,
  longAnswerRelease: LongAnswerReleaseSchema,
};

export const CreateAssessmentSchema = z
  .object({
    ...assessmentFields,
    /** The institute it is for. Without one it is private. It cannot be changed later. */
    instituteId: z.number().int().positive().nullish(),
  })
  .superRefine(checkPassages);

export const UpdateAssessmentSchema = z.object({
  title: TitleSchema.optional(),
  prompt: z.string().max(5000).optional().nullable(),
  externalLinks: SourceLinksSchema.optional(),
  questionBlocks: QuestionBlocksSchema.optional(),
  /** Sent with the blocks. Blocks without passages remove the passages there were. */
  passages: PassagesSchema.optional(),
  language: AssessmentLanguageSchema.optional(),
  maxAttempts: MaxAttemptsSchema.optional(),
  ...examWindowFields,
  longAnswerRelease: LongAnswerReleaseSchema,
  /** The revision that was edited. Without it, the newest one is replaced. */
  revision: z.number().int().positive().optional(),
}).superRefine(checkPassages);

export const EnrollStudentSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

/** The most students enrolled, or selected with "Select all", in one request. */
export const MAX_BULK_ENROLLMENTS = 1000;

export const StudentIdsSchema = z.object({
  studentIds: z.array(z.number().int().positive()).min(1).max(MAX_BULK_ENROLLMENTS),
  /** The class they were chosen from, which their results then count for. */
  classId: z.number().int().positive().optional(),
});

export const CandidateFiltersSchema = z.object({
  search: z.string().trim().max(200).optional(),
  /** Registered by the requester, by the student, or by someone else. */
  source: z.enum(["mine", "self", "other"]).optional(),
  registeredFrom: z.coerce.date().optional(),
  registeredBefore: z.coerce.date().optional(),
  /** Only students enrolled in this other assessment. */
  fromAssessmentId: z.coerce.number().int().positive().optional(),
  /** Only students of this class of the institute. */
  classId: z.coerce.number().int().positive().optional(),
});
export type CandidateFilters = z.infer<typeof CandidateFiltersSchema>;

export const CandidatesQuerySchema = CandidateFiltersSchema.extend({
  status: z.enum(["not_enrolled", "enrolled", "all"]).default("not_enrolled"),
  sort: z.enum(["newest", "oldest", "name_asc", "name_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type CandidatesQuery = z.infer<typeof CandidatesQuerySchema>;

export const MAX_PAPER_QUESTIONS = 200;

export const ReplaceQuestionSchema = z.object({
  questionType: z.enum(questionTypeEnum.enumValues),
  /** The block the replaced question came from, if it is known and still exists. */
  blockId: z.number().int().positive().optional(),
  language: z.enum(["en", "ur", "ar", "fa", "all"]),
  /** The text of every question on the paper, the replaced one included. */
  existing: z.array(z.string().max(10_000)).max(MAX_PAPER_QUESTIONS).default([]),
  /** The passage it is about, as it stands on the paper. */
  passage: PassageTextSchema.optional(),
});
export type ReplaceQuestionInput = z.infer<typeof ReplaceQuestionSchema>;

/** 400 KB of image as base64. */
const MAX_LOGO_LENGTH = 550_000;

const PhysicalPaperQuestionSchema = z.object({
  questionNumber: z.number().optional(),
  questionText: z.string().min(1),
  questionType: z.string().optional(),
  options: z.array(z.string()).optional(),
  leftItems: z.array(z.string()).optional(),
  rightItems: z.array(z.string()).optional(),
  extraItems: z.array(z.string()).optional(),
  correctAnswer: z.string().optional(),
  marks: z.number().optional(),
  wordLimit: z.number().int().min(1).max(MAX_WORD_LIMIT).optional(),
  passage: PassagePositionSchema,
});

export const PhysicalPaperSchema = z.object({
  instituteName: z.string().min(1),
  teacherName: z.string().min(1),
  subjectName: z.string().min(1),
  examTitle: z.string().trim().max(120).optional(),
  className: z.string().trim().max(60).optional(),
  paperDate: z.string().min(1),
  paperTime: z.string().optional(),
  paperDuration: z.string().min(1),
  totalMarks: z.coerce.number().transform((val) => Math.abs(val)).refine((val) => val > 0, "Total marks must be greater than 0"),
  notes: z.string().optional(),
  pageSize: z.enum(["A4", "A5", "LETTER"]).default("A4"),
  textSize: z.enum(["small", "normal", "large"]).default("normal"),
  columns: z.union([z.literal(1), z.literal(2)]).default(1),
  sectionStart: z.enum(["continue", "column", "page"]).default("continue"),
  /** By question type, how many questions of that section to answer. */
  sectionAttempts: z.record(z.string(), z.number().int().min(1)).optional(),
  /** A JPEG data URL. JPEG only: unlike PNG, it is placed in the PDF without being decoded. */
  logo: z
    .string()
    .max(MAX_LOGO_LENGTH, "The logo is too large. Use an image under 400 KB.")
    .startsWith("data:image/jpeg;base64,", "The logo must be a JPEG image.")
    .optional(),
  language: z.string().default("en"),
  questions: z.array(PhysicalPaperQuestionSchema).max(MAX_PAPER_QUESTIONS).optional(),
  passages: PaperPassagesSchema.default([]),
  includeStudentInfo: z.boolean().default(true),
  includeAnswerSheet: z.boolean().default(false),
  showMarksPerQuestion: z.boolean().default(true),
  shortAnswerLines: z.union([z.literal("marks"), z.number().int().min(0).max(8)]).default("marks"),
  showMarksTable: z.boolean().default(false),
  watermark: z.string().trim().max(30).optional(),
  versionCount: z.number().int().min(1).max(4).default(1),
  /** Which version to print, counted from 0. */
  version: z.number().int().min(0).max(3).default(0),
  document: z.enum(["paper", "answer_key"]).default("paper"),
  /** A Word file can be edited. It has no answer sheet and no watermark. */
  format: z.enum(["pdf", "docx"]).default("pdf"),
}).refine((paper) => paper.version < paper.versionCount, {
  message: "That version does not exist.",
  path: ["version"],
});

export type CreateAssessmentInput = z.infer<typeof CreateAssessmentSchema>;
export type UpdateAssessmentInput = z.infer<typeof UpdateAssessmentSchema>;
export type PhysicalPaperInput = z.infer<typeof PhysicalPaperSchema>;
