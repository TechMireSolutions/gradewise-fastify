import { z } from "zod";

export const QuestionBlockSchema = z
  .object({
    questionType: z.enum(["multiple_choice", "short_answer", "true_false", "matching", "fill_in_the_blank"]),
    questionCount: z.coerce.number().int().min(1).max(50).default(5),
    durationPerQuestion: z.coerce.number().int().min(30).max(600).default(60),
    numOptions: z.coerce.number().int().min(2).max(6).optional().default(4),
    leftCount: z.coerce.number().int().min(2).max(10).optional().default(3),
    rightCount: z.coerce.number().int().min(2).max(10).optional().default(4),
    positiveMarks: z.coerce
      .number()
      .transform((val) => Math.abs(val))
      .refine((val) => val > 0, "Positive marks must be greater than 0")
      .refine((val) => val <= 100, "Positive marks cannot exceed 100")
      .default(1),
    negativeMarks: z.coerce
      .number()
      .refine((val) => Math.abs(val) <= 100, "Negative marks deduction cannot exceed 100")
      .default(0.25),
  })
  .refine(
    (data) => Math.abs(Number(data.negativeMarks ?? 0)) <= Number(data.positiveMarks ?? 1),
    {
      message: "Negative marks deduction cannot exceed positive marks per question (total number)",
      path: ["negativeMarks"],
    }
  );

export const AssessmentLanguageSchema = z.enum(["en", "ur", "ar", "fa"]).default("en");

export const MaxAttemptsSchema = z.coerce
  .number()
  .int("Number of attempts must be a whole number")
  .min(1, "Number of attempts must be at least 1")
  .max(20, "Number of attempts cannot exceed 20");

export const CreateAssessmentSchema = z.object({
  title: z.string().min(1).max(255).trim(),
  prompt: z.string().max(5000).optional(),
  externalLinks: z.array(z.string().url()).optional().default([]),
  questionBlocks: z.array(QuestionBlockSchema).min(1).max(10),
  language: AssessmentLanguageSchema,
  maxAttempts: MaxAttemptsSchema.default(1),
});

export const UpdateAssessmentSchema = z.object({
  title: z.string().min(1).max(255).trim().optional(),
  prompt: z.string().max(5000).optional().nullable(),
  externalLinks: z.array(z.string().url()).optional(),
  questionBlocks: z.array(QuestionBlockSchema).min(1).max(10).optional(),
  language: AssessmentLanguageSchema.optional(),
  maxAttempts: MaxAttemptsSchema.optional(),
});

export const GenerateAssessmentSchema = z.object({
  studentId: z.number().int().positive(),
  language: z.string().min(2).max(10).default("en"),
});

export const EnrollStudentSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const PhysicalPaperQuestionSchema = z.object({
  questionNumber: z.number().optional(),
  questionText: z.string().min(1),
  questionType: z.string().optional(),
  options: z.array(z.string()).optional(),
  leftItems: z.array(z.string()).optional(),
  rightItems: z.array(z.string()).optional(),
  correctAnswer: z.string().optional(),
  marks: z.number().optional(),
});

export const PhysicalPaperSchema = z.object({
  instituteName: z.string().min(1),
  teacherName: z.string().min(1),
  subjectName: z.string().min(1),
  paperDate: z.string().min(1),
  paperTime: z.string().min(1),
  paperDuration: z.string().min(1),
  totalMarks: z.coerce.number().transform((val) => Math.abs(val)).refine((val) => val > 0, "Total marks must be greater than 0"),
  notes: z.string().optional(),
  pageSize: z.enum(["A4", "A5", "LETTER"]).default("A4"),
  headerFontSize: z.number().int().min(8).max(40).default(14),
  bodyFontSize: z.number().int().min(8).max(24).default(11),
  optionFontSize: z.number().int().min(8).max(24).optional(),
  outputFormat: z.enum(["pdf", "docx"]).default("pdf"),
  language: z.string().default("en"),
  questions: z.array(PhysicalPaperQuestionSchema).optional(),
  includeAnswerKey: z.boolean().default(true),
  includeStudentInfo: z.boolean().default(true),
  groupBySection: z.boolean().default(true),
  showMarksPerQuestion: z.boolean().default(true),
  shortAnswerLines: z.number().int().min(0).max(8).default(2),
  shuffleQuestions: z.boolean().default(false),
  shuffleOptions: z.boolean().default(false),
  showPageNumbers: z.boolean().default(true),
});

export type CreateAssessmentInput = z.infer<typeof CreateAssessmentSchema>;
export type UpdateAssessmentInput = z.infer<typeof UpdateAssessmentSchema>;
export type PhysicalPaperInput = z.infer<typeof PhysicalPaperSchema>;
export type PhysicalPaperQuestionInput = z.infer<typeof PhysicalPaperQuestionSchema>;
