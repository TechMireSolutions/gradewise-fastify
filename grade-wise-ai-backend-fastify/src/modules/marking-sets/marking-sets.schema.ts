import { z } from "zod";
import { questionTypeEnum } from "../../db/schema.js";
import { checkMarking, markingFields } from "../assessments/assessments.schema.js";

export const MarkingSetSchema = z
  .object({
    name: z.string().trim().min(1, "Give the set a name").max(60, "A set's name can have at most 60 characters"),
    questionType: z.enum(questionTypeEnum.enumValues),
    ...markingFields,
  })
  .superRefine(checkMarking);
export type MarkingSetInput = z.infer<typeof MarkingSetSchema>;

const paramId = z.coerce.number().int().positive();
export const InstituteSetParamsSchema = z.object({ id: paramId, setId: paramId });
