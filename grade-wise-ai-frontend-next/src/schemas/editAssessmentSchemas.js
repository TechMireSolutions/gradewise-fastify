import { z } from "zod";
import { parseZodFieldErrors } from "../utils/parseZodFieldErrors.js";

// Constants
export const ASSESSMENT_CONSTANTS = {
  MIN_TITLE_LENGTH: 3,
  MAX_TITLE_LENGTH: 200,
  MIN_PROMPT_LENGTH: 10,
  MAX_PROMPT_LENGTH: 5000,
  MIN_QUESTION_COUNT: 1,
  MAX_QUESTION_COUNT: 100,
  MIN_DURATION: 30,
  MAX_DURATION: 600,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 6,
  MIN_MARKS: 0,
  MAX_MARKS: 100,
  QUESTION_TYPES: ['multiple_choice', 'short_answer', 'true_false', 'matching', 'fill_in_the_blank'],
  MAX_EXTERNAL_LINKS: 10,
  MIN_ATTEMPTS: 1,
  MAX_ATTEMPTS: 20,
};

// Question block schema
export const questionBlockSchema = z.object({
  question_type: z.enum(ASSESSMENT_CONSTANTS.QUESTION_TYPES, {
    errorMap: () => ({ message: "Invalid question type" })
  }),
  question_count: z.coerce.number()
    .int("Question count must be an integer")
    .min(ASSESSMENT_CONSTANTS.MIN_QUESTION_COUNT, `Minimum ${ASSESSMENT_CONSTANTS.MIN_QUESTION_COUNT} question required`)
    .max(ASSESSMENT_CONSTANTS.MAX_QUESTION_COUNT, `Maximum ${ASSESSMENT_CONSTANTS.MAX_QUESTION_COUNT} questions allowed`),
  duration_per_question: z.coerce.number()
    .int("Duration must be an integer")
    .min(ASSESSMENT_CONSTANTS.MIN_DURATION, `Minimum ${ASSESSMENT_CONSTANTS.MIN_DURATION} seconds required`)
    .max(ASSESSMENT_CONSTANTS.MAX_DURATION, `Maximum ${ASSESSMENT_CONSTANTS.MAX_DURATION} seconds allowed`),
  num_options: z.coerce.number()
    .int("Number of options must be an integer")
    .min(ASSESSMENT_CONSTANTS.MIN_OPTIONS, `Minimum ${ASSESSMENT_CONSTANTS.MIN_OPTIONS} options required`)
    .max(ASSESSMENT_CONSTANTS.MAX_OPTIONS, `Maximum ${ASSESSMENT_CONSTANTS.MAX_OPTIONS} options allowed`)
    .nullable()
    .optional(),
  positive_marks: z.coerce.number()
    .transform((v) => Math.abs(v))
    .refine((v) => v > 0, "Positive marks must be greater than 0")
    .refine((v) => v <= ASSESSMENT_CONSTANTS.MAX_MARKS, `Maximum ${ASSESSMENT_CONSTANTS.MAX_MARKS} marks allowed`)
    .nullable()
    .optional(),
  negative_marks: z.coerce.number()
    .refine((v) => Math.abs(v) <= ASSESSMENT_CONSTANTS.MAX_MARKS, `Maximum ${ASSESSMENT_CONSTANTS.MAX_MARKS} marks allowed`)
    .nullable()
    .optional()
}).refine(
  (data) => {
    if (data.negative_marks != null && data.positive_marks != null) {
      return Math.abs(Number(data.negative_marks)) <= Number(data.positive_marks);
    }
    return true;
  },
  {
    message: "Negative marks deduction cannot exceed positive marks per question (total number)",
    path: ["negative_marks"]
  }
).refine(
  (data) => {
    if (data.question_type === 'multiple_choice') {
      return data.num_options !== null && data.num_options !== undefined;
    }
    return true;
  },
  {
    message: "Number of options is required for multiple choice questions",
    path: ["num_options"]
  }
);

// URL validation schema
const urlSchema = z.string().url("Invalid URL format").or(z.literal(""));

// Assessment form schema
export const assessmentFormSchema = z.object({
  title: z.string()
    .min(ASSESSMENT_CONSTANTS.MIN_TITLE_LENGTH, `Title must be at least ${ASSESSMENT_CONSTANTS.MIN_TITLE_LENGTH} characters`)
    .max(ASSESSMENT_CONSTANTS.MAX_TITLE_LENGTH, `Title must not exceed ${ASSESSMENT_CONSTANTS.MAX_TITLE_LENGTH} characters`)
    .trim(),
  prompt: z.string()
    .max(ASSESSMENT_CONSTANTS.MAX_PROMPT_LENGTH, `Prompt must not exceed ${ASSESSMENT_CONSTANTS.MAX_PROMPT_LENGTH} characters`)
    .optional()
    .nullable(),
  externalLinks: z.array(urlSchema)
    .max(ASSESSMENT_CONSTANTS.MAX_EXTERNAL_LINKS, `Maximum ${ASSESSMENT_CONSTANTS.MAX_EXTERNAL_LINKS} external links allowed`)
    .optional()
    .default([]),
  max_attempts: z.coerce.number()
    .int("Number of attempts must be a whole number")
    .min(ASSESSMENT_CONSTANTS.MIN_ATTEMPTS, `Minimum ${ASSESSMENT_CONSTANTS.MIN_ATTEMPTS} attempt required`)
    .max(ASSESSMENT_CONSTANTS.MAX_ATTEMPTS, `Maximum ${ASSESSMENT_CONSTANTS.MAX_ATTEMPTS} attempts allowed`)
    .optional(),
  questionBlocks: z.array(questionBlockSchema)
    .min(1, "At least one question block is required")
    .max(20, "Maximum 20 question blocks allowed")
}).refine(
  (data) => {
    // At least one of: prompt or external resource links must be provided.
    const hasPrompt = data.prompt && data.prompt.trim().length >= ASSESSMENT_CONSTANTS.MIN_PROMPT_LENGTH;
    const hasLinks = data.externalLinks && data.externalLinks.some(link => link.trim().length > 0);
    return hasPrompt || hasLinks;
  },
  {
    message: "Please provide an AI Prompt (10+ characters) or at least one Resource Link",
    path: ["prompt"]
  }
);

// Validation helper functions
export const validateAssessmentForm = (formData) => {
  try {
    assessmentFormSchema.parse(formData);
    return { success: true };
  } catch (error) {
    const fieldErrors = parseZodFieldErrors(error);
    if (fieldErrors) {
      const errorMessages = Object.entries(fieldErrors)
        .map(([path, message]) => `${path}: ${message}`)
        .join("\n");
      return { success: false, error: errorMessages, fieldErrors };
    }
    return { success: false, error: "Validation failed" };
  }
};

export const validateQuestionBlock = (block) => {
  try {
    questionBlockSchema.parse(block);
    return { success: true };
  } catch (error) {
    const fieldErrors = parseZodFieldErrors(error);
    if (fieldErrors) {
      const firstError = Object.values(fieldErrors)[0];
      return { success: false, error: firstError };
    }
    return { success: false, error: "Question block validation failed" };
  }
};
