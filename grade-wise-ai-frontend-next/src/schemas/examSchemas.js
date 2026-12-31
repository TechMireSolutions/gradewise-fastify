import { z } from "zod";
import { ASSESSMENT_LIMITS } from "../config/assessmentRules.js";
import { readSubjectTimes } from "../utils/exams.js";
import { getScheduleErrors } from "../views/Instructor/AssessmentManagement/utils/assessmentSchedule.js";

const { MIN_TITLE, MAX_TITLE } = ASSESSMENT_LIMITS;
const title = z
  .string()
  .trim()
  .min(MIN_TITLE, `Use at least ${MIN_TITLE} characters`)
  .max(MAX_TITLE, `Use ${MAX_TITLE} characters or fewer`);

/** The text of a number field. Empty means that there is no pass mark. */
const passPercent = z
  .string()
  .trim()
  .refine((text) => text === "" || (/^\d{1,3}$/.test(text) && Number(text) <= 100), "Enter a whole number from 0 to 100, or leave it empty");

export const examSchema = z.object({ title, releaseMode: z.enum(["manual", "at_once"]) });

/** The dates' and times' names are those that `getScheduleErrors` reports. */
export const subjectSchema = z
  .looseObject({ title, teacherId: z.string().min(1, "Choose a teacher").optional(), passPercent })
  .superRefine((values, context) => {
    for (const [name, message] of Object.entries(getScheduleErrors(readSubjectTimes(values)))) {
      context.addIssue({ code: "custom", path: [name], message });
    }
  });

export const existingSubjectSchema = z.object({ assessmentId: z.string().min(1, "Choose an assessment"), passPercent });
