import { create } from "zustand";
import toast from "react-hot-toast";
import { createSectionLoader, createStoreRequest, idleSections } from "@/lib/storeRequest.js";
import {
  fetchInstructorAssessmentsAPI,
  fetchAssessmentStudentsAPI,
  fetchStudentQuestionsAPI,
  fetchInstructorOverviewAPI,
  changeMarkAPI,
} from "./api.js";

/** One student's answers with the details of their report: `{ attemptId, questions, language, report, canChangeMarks }`. */
async function loadStudentAnswers(assessmentId, studentId) {
  const payload = (await fetchStudentQuestionsAPI(assessmentId, studentId)).data.data;
  return {
    attemptId: payload?.attemptId ?? null,
    questions: payload?.questions ?? [],
    language: payload?.language,
    report: payload?.report ?? null,
    canChangeMarks: payload?.canChangeMarks === true,
  };
}

const NO_ANSWERS = { attemptId: null, questions: [], language: undefined, report: null, canChangeMarks: false };

const useInstructorAnalyticsStore = create((set, get) => {
  const request = createStoreRequest(set);
  const { load, cancel } = createSectionLoader(set);
  const onError = (message) => toast.error(message);

  return {
    overview: {
      assessments: 0,
      executedAssessments: 0,
      totalStudents: 0,
      completedAttempts: 0,
    },
    loading: false,
    hasLoaded: false,
    error: null,
    /** Loading and error of each part of the analytics page. */
    sections: idleSections(["assessments", "students", "answers"]),
    assessmentsLoaded: false,
    /** Whose assessments the list holds, as in `useAssessmentScope`. */
    assessmentsScope: "mine",
    assessments: [],
    students: [],
    studentAnswers: NO_ANSWERS,
    selectedAssessmentId: null,
    selectedStudentId: null,

    getInstructorOverview: (silent = false) =>
      request("Failed to fetch overview", async () => {
        const data = (await fetchInstructorOverviewAPI()).data.data || {};
        return {
          overview: {
            assessments: data.totalAssessments ?? 0,
            executedAssessments: data.executedAssessments ?? 0,
            totalStudents: data.totalStudents ?? 0,
            completedAttempts: data.completedAttempts ?? 0,
          },
          hasLoaded: true,
          result: data,
        };
      }, { silent, onError }),

    fetchAssessments: ({ scope, params }) =>
      load("assessments", "The assessments could not be loaded.", async () => {
        const res = await fetchInstructorAssessmentsAPI(params);
        return { assessments: res.data.data || [], assessmentsLoaded: true };
      }, get().assessmentsScope === scope ? {} : { assessmentsScope: scope, assessments: [], assessmentsLoaded: false }),

    fetchAssessmentStudents: (assessmentId) => {
      cancel("answers");
      return load("students", "Student results could not be loaded.", async () => {
        const res = await fetchAssessmentStudentsAPI(assessmentId);
        return { students: res.data.data || [] };
      }, { students: [], studentAnswers: NO_ANSWERS, selectedAssessmentId: assessmentId, selectedStudentId: null });
    },

    fetchStudentQuestions: (assessmentId, studentId) =>
      load("answers", "The answers could not be loaded.", async () => ({
        studentAnswers: await loadStudentAnswers(assessmentId, studentId),
      }), { studentAnswers: NO_ANSWERS, selectedStudentId: studentId }),

    /**
     * Saves a mark given by hand, then reads the figures that follow from it. Rejects only when the
     * mark was not saved.
     */
    changeMark: async (questionId, mark) => {
      const { selectedAssessmentId, selectedStudentId, studentAnswers } = get();
      await changeMarkAPI(studentAnswers.attemptId, questionId, mark);
      try {
        const [answers, students] = await Promise.all([
          loadStudentAnswers(selectedAssessmentId, selectedStudentId),
          fetchAssessmentStudentsAPI(selectedAssessmentId),
        ]);
        const now = get();
        if (now.selectedAssessmentId !== selectedAssessmentId) return;
        set({
          students: students.data.data || [],
          ...(now.selectedStudentId === selectedStudentId && { studentAnswers: answers }),
        });
        toast.success("Mark saved.");
      } catch {
        toast.error("The mark was saved, but the page could not be updated. Reload it to see the new result.");
      }
    },

    /** For a download: leaves the answers that are open on the page as they are. */
    getStudentAnswers: loadStudentAnswers,
  };
});

export default useInstructorAnalyticsStore;
