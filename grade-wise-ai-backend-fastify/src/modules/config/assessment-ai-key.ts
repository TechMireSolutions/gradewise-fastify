/** Decides whose AI key pays for an assessment. Everything that writes or grades one asks here. */
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import type { Assessment } from "../../db/schema.js";
import { AppError } from "../../utils/errors.js";
import { INSTITUTE_KEY_PROBLEM, requireInstituteKey } from "../institutes/institute-ai-key.service.js";
import { enforceStudentByokPolicy, getInstructorEphemeralProvider } from "./byok.service.js";

type OwnedAssessment = Pick<Assessment, "instructorId" | "instituteId">;

export const isInstituteKeyProblem = (err: unknown): boolean =>
  err instanceof AppError && err.code === INSTITUTE_KEY_PROBLEM;

/**
 * The key for writing questions, or undefined for the platform's. An institute's assessment
 * uses only the institute's own key, and stops when that one is missing or refused.
 */
export async function resolveAssessmentAiKey(
  assessment: OwnedAssessment
): Promise<EphemeralProviderConfig | undefined> {
  if (assessment.instituteId) return requireInstituteKey(assessment.instituteId);
  return (await getInstructorEphemeralProvider(assessment.instructorId)) ?? undefined;
}

export interface GradingKey {
  ephemeralProvider?: EphemeralProviderConfig;
  /** Nobody can pay right now, so the answers wait to be graded later. */
  isUnavailable?: boolean;
}

/** The key for grading one student's answers: the institute's, or else the student's or the platform's. */
export async function resolveGradingKey(
  assessment: OwnedAssessment | undefined,
  studentId: number,
  typedKey?: EphemeralProviderConfig
): Promise<GradingKey> {
  if (!assessment?.instituteId) {
    return { ephemeralProvider: await enforceStudentByokPolicy(typedKey, studentId) };
  }
  try {
    return { ephemeralProvider: await requireInstituteKey(assessment.instituteId) };
  } catch (err) {
    // A handed-in exam is always kept, whatever is wrong with the key.
    if (isInstituteKeyProblem(err)) return { isUnavailable: true };
    throw err;
  }
}
