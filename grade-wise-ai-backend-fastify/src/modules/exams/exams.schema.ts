import { z } from "zod";
import { EXAM_RELEASE_MODES } from "../../db/schema.js";
import { IdParamSchema } from "../../schemas/common.js";
import { ExamTimeSchema, MAX_BULK_ENROLLMENTS } from "../assessments/assessments.schema.js";

const id = z.number().int().positive();
const TitleSchema = z.string().trim().min(3).max(200);
const PassPercentSchema = z.number().int().min(0).max(100).nullable();

export const SubjectParamsSchema = IdParamSchema.extend({ assessmentId: z.coerce.number().int().positive() });

/** Private exams, or with an id those of an institute. */
export const ExamsQuerySchema = z.object({ instituteId: z.coerce.number().int().positive().optional() });

export const CreateExamSchema = z.object({
  title: TitleSchema,
  releaseMode: z.enum(EXAM_RELEASE_MODES).default("manual"),
  instituteId: id.nullish(),
});
export type CreateExamInput = z.infer<typeof CreateExamSchema>;

export const UpdateExamSchema = z.object({
  title: TitleSchema.optional(),
  releaseMode: z.enum(EXAM_RELEASE_MODES).optional(),
  /** Releases the results to the students, or takes them back. */
  isReleased: z.boolean().optional(),
});
export type UpdateExamInput = z.infer<typeof UpdateExamSchema>;

const subjectFields = {
  title: TitleSchema,
  /** Who writes the questions. Without one, the person whose exam it is. */
  teacherId: id.optional(),
  opensAt: ExamTimeSchema.default(null),
  closesAt: ExamTimeSchema.default(null),
  passPercent: PassPercentSchema.default(null),
};

/** A new subject, or an assessment that already exists. */
export const AddSubjectSchema = z.union([
  z.object({ assessmentId: id, passPercent: PassPercentSchema.default(null) }),
  z.object(subjectFields),
]);
export type AddSubjectInput = z.infer<typeof AddSubjectSchema>;

export const UpdateSubjectSchema = z.object(subjectFields);
export type UpdateSubjectInput = z.infer<typeof UpdateSubjectSchema>;

/** `subjectIds` are assessments of the exam. Without them, all of its subjects. */
const SubjectIdsSchema = z.array(id).min(1).max(50).optional();
const ExamStudentIdsSchema = z.array(id).min(1).max(MAX_BULK_ENROLLMENTS);

export const EnrollInExamSchema = z.union([
  z.object({ classId: id, subjectIds: SubjectIdsSchema }),
  z.object({ studentIds: ExamStudentIdsSchema, subjectIds: SubjectIdsSchema }),
]);
export type EnrollInExamInput = z.infer<typeof EnrollInExamSchema>;

export const RemoveFromExamSchema = z.object({ studentIds: ExamStudentIdsSchema, subjectIds: SubjectIdsSchema });
export type RemoveFromExamInput = z.infer<typeof RemoveFromExamSchema>;
