import { create } from "zustand";
import toast from "react-hot-toast";
import {
  fetchInstructorAssessmentsAPI,
  fetchAssessmentStudentsAPI,
  fetchStudentQuestionsAPI,
  fetchInstructorOverviewAPI,
} from "./api.js";

const useInstructorAnalyticsStore = create((set) => ({
  overview: {
    assessments: 0,
    executedAssessments: 0,
    resources: 0,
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

  getInstructorOverview: async (silent = false) => {
    try {
      if (!silent) set({ loading: true, error: null });
      const res = await fetchInstructorOverviewAPI();
      const data = res.data.data || {};
      
      // Mapping Backend Keys to Frontend UI Keys
      set({
        overview: {
          assessments: data.totalAssessments ?? 0,
          executedAssessments: data.executedAssessments ?? data.completedAttempts ?? 0,
          resources: data.totalResources ?? 0,
          totalStudents: data.totalStudents ?? 0,
          completedAttempts: data.completedAttempts ?? 0,
          averageScore: data.averageScore ?? 0,
        },
        loading: false,
        hasLoaded: true,
      });
      return data;
    } catch (err) {
      const msg = err.message || "Failed to fetch overview";
      set({ error: msg, loading: false });
      toast.error(msg);
      throw err;
    }
  },

  fetchAssessments: async () => {
    try {
      set({ loading: true, error: null, students: [], studentQuestions: [], selectedAssessmentId: null, selectedStudentId: null });
      const res = await fetchInstructorAssessmentsAPI();
      set({ assessments: res.data.data || [], loading: false });
    } catch (err) {
      const msg = err.message || "Failed to fetch assessments";
      set({ error: msg, loading: false });
      toast.error(msg);
    }
  },

  fetchAssessmentStudents: async (assessmentId) => {
    try {
      set({ loading: true, error: null, students: [], studentQuestions: [], selectedStudentId: null });
      const res = await fetchAssessmentStudentsAPI(assessmentId);
      set({ students: res.data.data || [], selectedAssessmentId: assessmentId, loading: false });
    } catch (err) {
      const msg = err.message || "Failed to fetch students";
      set({ error: msg, loading: false });
      toast.error(msg);
    }
  },

  fetchStudentQuestions: async (assessmentId, studentId) => {
    try {
      set({ loading: true, error: null, studentQuestions: [], selectedStudentId: null });
      const res = await fetchStudentQuestionsAPI(assessmentId, studentId);
      const payload = res.data.data;
      const questions = Array.isArray(payload) ? payload : payload?.questions || [];
      set({ studentQuestions: questions, selectedStudentId: studentId, loading: false });
    } catch (err) {
      const msg = err.message || "Failed to load answers";
      set({ error: msg, studentQuestions: [], selectedStudentId: null, loading: false });
      toast.error(msg);
    }
  },

  clearError: () => set({ error: null }),
}));

export default useInstructorAnalyticsStore;
