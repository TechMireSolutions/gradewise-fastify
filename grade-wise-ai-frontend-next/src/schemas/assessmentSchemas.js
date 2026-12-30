// assessmentSchemas.js
import { z } from "zod";

export const assessmentLanguages = [
  { value: "en", label: "English" },
  { value: "ur", label: "اردو (Urdu)" },
  { value: "ar", label: "العربية (Arabic)" },
  { value: "fa", label: "فارسی (Persian)" },
];

export const createAssessmentSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required").max(200, "Title cannot exceed 200 characters"),
    prompt: z.string().max(5000, "Prompt cannot exceed 5000 characters").optional(),
    language: z.enum(["en", "ur", "ar", "fa"]).default("en"),
    maxAttempts: z.coerce
      .number()
      .int("Number of attempts must be a whole number")
      .min(1, "Number of attempts must be at least 1")
      .max(20, "Number of attempts cannot exceed 20")
      .default(1),
    externalLinks: z
      .array(z.string().url("Invalid URL"))
      .max(10, "Maximum 10 resource links allowed")
      .optional(),

    questionBlocks: z
      .array(
        z
          .object({
            questionType: z.enum(["multiple_choice", "short_answer", "true_false", "matching", "fill_in_the_blank"]),
            questionCount: z.coerce
              .number()
              .int("Question count must be a whole number")
              .min(1, "Question count must be at least 1")
              .max(50, "Question count cannot exceed 50"),
            durationPerQuestion: z.coerce
              .number()
              .int("Duration must be a whole number")
              .min(30, "Duration must be at least 30 seconds")
              .max(600, "Duration cannot exceed 600 seconds"),
            numOptions: z.coerce.number().int().min(2).max(6).optional(),
            leftCount: z.coerce.number().int().min(2).max(10).optional(),
            rightCount: z.coerce.number().int().min(2).max(10).optional(),
            positiveMarks: z.coerce
              .number()
              .transform((v) => Math.abs(v))
              .refine((v) => v > 0, "Positive marks must be greater than 0")
              .refine((v) => v <= 100, "Positive marks cannot exceed 100")
              .default(1),
            negativeMarks: z.coerce
              .number()
              .refine((v) => Math.abs(v) <= 100, "Negative marks deduction cannot exceed 100")
              .default(0.25),
          })
          .refine(
            (b) => Math.abs(Number(b.negativeMarks ?? 0)) <= Number(b.positiveMarks ?? 1),
            {
              message: "Negative marks deduction cannot exceed positive marks per question (total number)",
              path: ["negativeMarks"],
            }
          )
      )
      .min(1, "At least one question block is required")
      .max(10, "Maximum 10 question blocks allowed"),
  })
  .superRefine((data, ctx) => {
    const hasPrompt = data.prompt?.trim();
    const hasLinks = data.externalLinks?.some((l) => l.trim());

    if (!hasPrompt && !hasLinks) {
      ctx.addIssue({
        path: ["prompt"],
        message: "Provide a Prompt or Resource Links",
      });
    }
  });
