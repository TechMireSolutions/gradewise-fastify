/** Facade: routes import every assessment operation from here. */
export {
  enrollStudentService,
  unenrollStudentService,
  getEnrolledStudentsService,
} from "./assessments-enrollment.service.js";
export {
  previewQuestionsService,
  getAssessmentAIPromptService,
} from "./assessments-preview.service.js";
export {
  createAssessmentService,
  cloneAssessmentService,
  getInstructorAssessmentsService,
  getAssessmentService,
  updateAssessmentService,
  deleteAssessmentService,
} from "./assessments-crud.service.js";
export { generatePhysicalPaperService } from "./assessments-paper.service.js";
