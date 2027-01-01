"use client";

import { SCOPED_ASSESSMENTS_KEY } from "@/features/assessments/api.js";
import { EXAMS_KEY } from "./useExams.js";
import useSaveActions from "./useSaveActions.js";

const KEYS = [EXAMS_KEY, SCOPED_ASSESSMENTS_KEY];

/** Changes to an exam: `save` and `attempt` of `useSaveActions`. */
const useExamActions = () => useSaveActions(KEYS);

export default useExamActions;
