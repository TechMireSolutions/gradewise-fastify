/** Writes a whole exam: the passages first, because their questions are about the text that they turn out to have. */
import type { Assessment, Passage, PassageText } from "../../db/schema.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { planPassageCalls, samplePassages, writePassages } from "./passage-writer.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { planExamCalls, type PlannedCall, writeQuestions, type WrittenQuestions } from "./question-writer.js";
import type { AssessmentContext } from "./source-context.js";

interface ExamInput {
  assessment: Pick<Assessment, "title" | "prompt">;
  blocks: QuestionBlockLike[];
  passages: Passage[];
  context: Pick<AssessmentContext, "assignments" | "passageTexts"> & Partial<Pick<AssessmentContext, "focus">>;
  language: string;
  ephemeralProvider?: EphemeralProviderConfig;
}

interface WrittenExam extends WrittenQuestions {
  /** By position. Null where there is no text, and then its questions are missing too. */
  passages: Array<PassageText | null>;
}

export async function writePassagesAndQuestions(exam: ExamInput): Promise<WrittenExam> {
  const { passages, error } = await writePassages(exam);
  const written = await writeQuestions({ ...exam, passages });
  return { passages, questions: written.questions, error: error ?? written.error };
}

/** What `writePassagesAndQuestions` would send to the AI, before anything is asked again. */
export const planWholeExam = (exam: ExamInput): PlannedCall[] => [
  ...planPassageCalls(exam),
  ...planExamCalls({ ...exam, passages: samplePassages(exam) }),
];
