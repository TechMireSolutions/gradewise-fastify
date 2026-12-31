import { create } from "zustand";
import toast from "react-hot-toast";
import { createStoreRequest } from "@/lib/storeRequest.js";
import {
  fetchInstructorAssessmentsAPI,
  fetchAssessmentStudentsAPI,
  fetchStudentQuestionsAPI,
  fetchInstructorOverviewAPI,
} from "./api.js";

const useInstructorAnalyticsStore = create((set) => {
  const request = createStoreRequest(set);
  /** For views that read `error` from the store instead of catching it. */
  const load = (step, message, work, options) =>
    request(message, work, { ...options, reset: { ...options.reset, failedStep: null } })
      .catch(() => set({ failedStep: step }));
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
    /** What the last failed load was for: "assessments", "students" or "answers". */
    failedStep: null,
    assessmentsLoaded: false,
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
            executedAssessments: data.executedAssessments ?? data.completedAttempts ?? 0,
            totalStudents: data.totalStudents ?? 0,
            completedAttempts: data.completedAttempts ?? 0,
            averageScore: data.averageScore ?? 0,
          },
          hasLoaded: true,
          result: data,
        };
      }, { silent, onError }),

    fetchAssessments: () =>
      load("assessments", "Your assessments could not be loaded.", async () => {
        const res = await fetchInstructorAssessmentsAPI();
        return { assessments: res.data.data || [], assessmentsLoaded: true };
      }, {
        reset: { students: [], studentQuestions: [], selectedAssessmentId: null, selectedStudentId: null },
      }),

    fetchAssessmentStudents: (assessmentId) =>
      load("students", "Student results could not be loaded.", async () => {
        const res = await fetchAssessmentStudentsAPI(assessmentId);
        return { students: res.data.data || [], selectedAssessmentId: assessmentId };
      }, { reset: { students: [], studentQuestions: [], selectedStudentId: null } }),

    fetchStudentQuestions: (assessmentId, studentId) =>
      load("answers", "The answers could not be loaded.", async () => {
        const payload = (await fetchStudentQuestionsAPI(assessmentId, studentId)).data.data;
        return {
          studentQuestions: Array.isArray(payload) ? payload : payload?.questions || [],
          selectedStudentId: studentId,
        };
      }, { reset: { studentQuestions: [], selectedStudentId: null } }),
  };
});

export default useInstructorAnalyticsStore;
