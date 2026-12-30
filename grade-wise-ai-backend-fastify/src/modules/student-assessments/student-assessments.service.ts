/**
 * Student Assessments Service (Facade)
 * Re-exports student attempt lifecycle and submission review services.
 */

export {
  startAssessmentService,
  getAssessmentGenerationStatusService,
} from "./student-attempts.service.js";

export { submitAssessmentService } from "./student-submit.service.js";

export {
  getSubmissionDetailsService,
} from "./student-submissions.service.js";
