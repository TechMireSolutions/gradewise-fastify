import { create } from "zustand";
import toast from "react-hot-toast";
import { createSectionLoader, createStoreRequest, idleSections } from "@/lib/storeRequest.js";
import {
  fetchInstructorAssessmentsAPI,
  fetchAssessmentStudentsAPI,
  fetchStudentQuestionsAPI,
  fetchInstructorOverviewAPI,
} from "./api.js";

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
      averageScore: 0,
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
    studentQuestions: [],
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
            averageScore: data.averageScore ?? 0,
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
      }, { students: [], studentQuestions: [], selectedAssessmentId: assessmentId, selectedStudentId: null });
    },

    fetchStudentQuestions: (assessmentId, studentId) =>
      load("answers", "The answers could not be loaded.", async () => {
        const payload = (await fetchStudentQuestionsAPI(assessmentId, studentId)).data.data;
        return { studentQuestions: Array.isArray(payload) ? payload : payload?.questions || [] };
      }, { studentQuestions: [], selectedStudentId: studentId }),
  };
});

export default useInstructorAnalyticsStore;
