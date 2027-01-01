import { z } from "zod";
import { assessmentFields } from "../assessments/assessments.schema.js";
import { checkPassages } from "../assessments/passages.schema.js";

const NameSchema = z.string().trim().min(1, "Give the template a name").max(60, "A template name can have at most 60 characters");

/** What a template keeps. Never the title or the links: those belong to one assessment. */
const { prompt, questionBlocks, passages, maxAttempts } = assessmentFields;
const TemplateContentSchema = z.object({ prompt, questionBlocks, passages, maxAttempts }).superRefine(checkPassages);

export const SaveTemplateSchema = z.object({ name: NameSchema, content: TemplateContentSchema });
export const RenameTemplateSchema = z.object({ name: NameSchema });
export type SaveTemplateInput = z.infer<typeof SaveTemplateSchema>;
