"use client";

import { SCOPED_ASSESSMENTS_KEY } from "@/features/assessments/api.js";
import { MARKING_SETS_KEY } from "@/features/marking-sets/api.js";
import { EXAMS_KEY } from "./useExams.js";
import { INSTITUTES_KEY } from "./useInstitutes.js";
import useSaveActions from "./useSaveActions.js";

const KEYS = [INSTITUTES_KEY, SCOPED_ASSESSMENTS_KEY, EXAMS_KEY, MARKING_SETS_KEY];

/** Changes to an institute: `save` and `attempt` of `useSaveActions`. */
const useInstituteActions = () => useSaveActions(KEYS);

export default useInstituteActions;
