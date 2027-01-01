/** The badge of an assessment in the instructor's lists. */
export function getAssessmentStatus({ is_executed: isExecuted, is_ready: isReady }) {
  if (isExecuted) return { variant: "success", label: "In use" };
  return { variant: "warning", label: isReady === false ? "Not written yet" : "Draft" };
}

/** Subjects a manager assigned to this teacher that still need questions. */
export const getAssignedWork = (assessments = []) =>
  assessments.filter(({ is_assigned: isAssigned, is_ready: isReady }) => isAssigned && isReady === false);
