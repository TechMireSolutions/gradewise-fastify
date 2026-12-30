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
  const load = (...args) => request(...args).catch(() => {});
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
      load("Failed to fetch assessments", async () => {
        const res = await fetchInstructorAssessmentsAPI();
        return { assessments: res.data.data || [] };
      }, {
        reset: { students: [], studentQuestions: [], selectedAssessmentId: null, selectedStudentId: null },
        onError,
      }),

    fetchAssessmentStudents: (assessmentId) =>
      load("Failed to fetch students", async () => {
        const res = await fetchAssessmentStudentsAPI(assessmentId);
        return { students: res.data.data || [], selectedAssessmentId: assessmentId };
      }, { reset: { students: [], studentQuestions: [], selectedStudentId: null }, onError }),

    fetchStudentQuestions: (assessmentId, studentId) =>
      load("Failed to load answers", async () => {
        const payload = (await fetchStudentQuestionsAPI(assessmentId, studentId)).data.data;
        return {
          studentQuestions: Array.isArray(payload) ? payload : payload?.questions || [],
          selectedStudentId: studentId,
        };
      }, { reset: { studentQuestions: [], selectedStudentId: null }, onError }),
  };
});

export default useInstructorAnalyticsStore;
