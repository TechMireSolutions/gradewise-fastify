import { create } from "zustand";
import {
  fetchInstructorAssessments,
  fetchAssessmentById,
  createAssessmentApi,
  updateAssessmentApi,
  deleteAssessmentApi,
  cloneAssessmentApi,
  fetchEnrolledStudentsApi,
  enrollStudentApi,
  unenrollStudentApi,
  fetchPreviewQuestionsApi,
  fetchAIPromptApi,
  generatePhysicalPaperApi,
} from "./api.js";

/** Reads the backend's "fewer PDF pages than questions" note from a paper response. */
function readPageCoverageWarning(headers) {
  const raw = headers?.["x-page-coverage-warning"];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

const useAssessmentStore = create((set) => ({
  assessments: [],
  currentAssessment: null,
  enrolledStudents: [],
  loading: false,
  hasLoaded: false,
  error: null,
  pageCoverageWarning: null,

  /* =========================
     Instructor
  ========================= */

  getInstructorAssessments: async (silent = false) => {
    if (!silent) set({ loading: true, error: null });
    try {
      const response = await fetchInstructorAssessments();
      const list = (response.data?.data || []).map((a) => ({
        ...a,
        is_executed: a.is_executed || false,
      }));
      set({
        assessments: list,
        loading: false,
        hasLoaded: true,
      });
      return list;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to fetch assessments";
      set({ error: message, loading: false });
      throw error;
    }
  },

  getAssessmentById: async (assessmentId) => {
    set({ loading: true, error: null });
    try {
      const response = await fetchAssessmentById(assessmentId);
      set({ currentAssessment: response.data.data, loading: false });
      return response.data.data;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to fetch assessment";
      set({ error: message, loading: false });
      throw error;
    }
  },

  createAssessment: async (formData) => {
    set({ loading: true, error: null });
    try {
      const response = await createAssessmentApi(formData);
      set((state) => ({
        assessments: [{ ...response.data.data, is_executed: false }, ...state.assessments],
        loading: false,
      }));
      return response.data.data;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to create assessment";
      set({ error: message, loading: false });
      throw error;
    }
  },

  updateAssessment: async (assessmentId, formData) => {
    set({ loading: true, error: null });
    try {
      const response = await updateAssessmentApi(assessmentId, formData);
      const updatedData = response.data?.data || response.data;
      set((state) => ({
        assessments: state.assessments.map((a) =>
          a.id === assessmentId
            ? { ...a, ...updatedData, is_executed: a.is_executed }
            : a
        ),
        currentAssessment: updatedData,
        loading: false,
      }));
      return updatedData;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to update assessment";
      set({ error: message, loading: false });
      throw error;
    }
  },

  deleteAssessment: async (assessmentId) => {
    set({ loading: true, error: null });
    try {
      await deleteAssessmentApi(assessmentId);
      set((state) => ({
        assessments: state.assessments.filter((a) => a.id !== assessmentId),
        loading: false,
      }));
    } catch (error) {
      const message = error.response?.data?.message || "Failed to delete assessment";
      set({ error: message, loading: false });
      throw error;
    }
  },

  cloneAssessment: async (assessmentId) => {
    set({ loading: true, error: null });
    try {
      const response = await cloneAssessmentApi(assessmentId);
      const cloned = response.data?.data;
      if (cloned) {
        set((state) => ({
          assessments: [
            {
              ...cloned,
              is_executed: cloned.is_executed ?? cloned.isExecuted ?? false,
            },
            ...state.assessments,
          ],
          loading: false,
        }));
      }
      return cloned;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to clone assessment";
      set({ error: message, loading: false });
      throw error;
    }
  },

  /* =========================
     Physical Paper
  ========================= */

  generatePhysicalPaper: async (assessmentId, payload) => {
    set({ loading: true, error: null });
    try {
      const response = await generatePhysicalPaperApi(assessmentId, payload, {
        responseType: "blob",
        // Do NOT pass a custom headers object here — the axios interceptor
        // already attaches Authorization: Bearer <token> automatically.
        // Passing headers: {} would wipe the Authorization header in production.
      });

      set({
        loading: false,
        pageCoverageWarning: readPageCoverageWarning(response.headers),
      });
      return new Blob([response.data], { type: "application/pdf" });

    } catch (error) {
      // When responseType is "blob" and the server returns a JSON error (or HTML proxy error),
      // axios gives us a Blob instead of a plain object — read it as text first.
      const status = error.response?.status || error.status;
      let message = "Failed to generate physical paper";

      if (error.response?.data instanceof Blob) {
        let text = "";
        try {
          text = await error.response.data.text();
          const parsed = JSON.parse(text);
          message = parsed?.message || parsed?.error || message;
        } catch {
          if (status === 504) {
            message =
              "Paper generation timed out on the server (504). Click 'Edit Questions First' to customize questions before downloading.";
          } else if (status === 502 || status === 503) {
            message = `Paper generation service is temporarily unavailable (${status}). Please try again.`;
          } else if (status === 403) {
            message = "Access denied (403). Please verify your permissions or sign in again.";
          } else if (status === 401) {
            message = "Your session has expired (401). Please sign in again.";
          } else if (status) {
            message = `Failed to generate physical paper (HTTP ${status}).`;
          }
        }
        console.error("[generatePhysicalPaper] HTTP error", {
          status,
          snippet: text.slice(0, 200),
        });
      } else {
        message = error.response?.data?.message || error.message || message;
      }

      set({ error: message, loading: false });
      throw new Error(message);
    }
  },

  /* =========================
     Enrollment
  ========================= */

  getEnrolledStudents: async (assessmentId) => {
    set({ loading: true, error: null });
    try {
      const response = await fetchEnrolledStudentsApi(assessmentId);
      const list = Array.isArray(response.data?.data)
        ? response.data.data.filter(Boolean)
        : [];
      set({ enrolledStudents: list, loading: false });
      return list;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to fetch enrolled students";
      set({ error: message, loading: false });
      throw error;
    }
  },

  enrollStudent: async (assessmentId, email) => {
    set({ loading: true, error: null });
    try {
      const response = await enrollStudentApi(assessmentId, email);
      const created = response.data?.data;
      set((state) => ({
        enrolledStudents: created
          ? [...state.enrolledStudents.filter(Boolean), created]
          : state.enrolledStudents.filter(Boolean),
        loading: false,
      }));
      return created;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to enroll student";
      set({ error: message, loading: false });
      throw error;
    }
  },

  unenrollStudent: async (assessmentId, studentId) => {
    set({ loading: true, error: null });
    try {
      await unenrollStudentApi(assessmentId, studentId);
      set((state) => ({
        enrolledStudents: state.enrolledStudents.filter((s) => s && s.id !== studentId),
        loading: false,
      }));
    } catch (error) {
      const message = error.response?.data?.message || "Failed to unenroll student";
      set({ error: message, loading: false });
      throw error;
    }
  },

  /* =========================
     AI Preview
  ========================= */

  fetchPreviewQuestions: async (assessmentId, language) => {
    set({ loading: true, error: null });
    try {
      const response = await fetchPreviewQuestionsApi(assessmentId, language);
      set({
        loading: false,
        pageCoverageWarning: response.data.pageCoverage?.warning || null,
      });
      return response.data.questions;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to generate preview questions";
      set({ error: message, loading: false });
      throw error;
    }
  },

  getAIPrompt: async (assessmentId, language) => {
    try {
      const response = await fetchAIPromptApi(assessmentId, language);
      return response.data.data;
    } catch (error) {
      const message = error.response?.data?.message || "Failed to load AI prompt";
      throw new Error(message);
    }
  },

  /* =========================
     Utilities
  ========================= */

  clearError: () => set({ error: null }),
  clearCurrentAssessment: () => set({ currentAssessment: null }),
}));

export default useAssessmentStore;
