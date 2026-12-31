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
import { createStoreRequest } from "@/lib/storeRequest.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** Reads a response header that the backend writes as URI-encoded text. */
function readEncodedHeader(headers, name) {
  const raw = headers?.[name];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

const useAssessmentStore = create((set, get) => {
  const request = createStoreRequest(set);

  return {
    assessments: [],
    currentAssessment: null,
    enrolledStudents: [],
    /** The assessment `enrolledStudents` belongs to, as text. */
    rosterAssessmentId: null,
    loading: false,
    hasLoaded: false,
    error: null,
    pageCoverageWarning: null,

    /* =========================
       Instructor
    ========================= */

    getInstructorAssessments: (silent = false) =>
      request("Failed to fetch assessments", async () => {
        const response = await fetchInstructorAssessments();
        const assessments = (response.data?.data || []).map((a) => ({
          ...a,
          is_executed: a.is_executed || false,
        }));
        return { assessments, hasLoaded: true, result: assessments };
      }, { silent }),

    getAssessmentById: (assessmentId) =>
      request("Failed to fetch assessment", async () => {
        const { data } = (await fetchAssessmentById(assessmentId)).data;
        return { currentAssessment: data, result: data };
      }),

    createAssessment: (formData) =>
      request("Failed to create assessment", async () => {
        const { data } = (await createAssessmentApi(formData)).data;
        return {
          assessments: [{ ...data, is_executed: false }, ...get().assessments],
          result: data,
        };
      }),

    updateAssessment: (assessmentId, formData) =>
      request("Failed to update assessment", async () => {
        const response = await updateAssessmentApi(assessmentId, formData);
        const updated = response.data?.data || response.data;
        return {
          assessments: get().assessments.map((a) =>
            a.id === assessmentId ? { ...a, ...updated, is_executed: a.is_executed } : a
          ),
          currentAssessment: updated,
          result: updated,
        };
      }),

    deleteAssessment: (assessmentId) =>
      request("Failed to delete assessment", async () => {
        await deleteAssessmentApi(assessmentId);
        return { assessments: get().assessments.filter((a) => a.id !== assessmentId) };
      }),

    cloneAssessment: (assessmentId) =>
      request("Failed to clone assessment", async () => {
        const cloned = (await cloneAssessmentApi(assessmentId)).data?.data;
        if (!cloned) return { result: cloned };
        const copy = { ...cloned, is_executed: cloned.is_executed ?? cloned.isExecuted ?? false };
        return { assessments: [copy, ...get().assessments], result: cloned };
      }),

    /* =========================
       Physical Paper
    ========================= */

    // Papers and previews leave `loading` and `error` alone: those describe the
    // page behind the dialog, which must stay as it is.
    generatePhysicalPaper: async (assessmentId, payload) => {
      try {
        const response = await generatePhysicalPaperApi(assessmentId, payload, {
          responseType: "blob",
        });

        return {
          blob: response.data,
          /** Characters and formula code that are missing from the paper. */
          unprintable: readEncodedHeader(response.headers, "x-unprintable-text"),
        };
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
                "The server took too long to make the paper (504). Please try again.";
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
          message = getErrorMessage(error, message);
        }

        throw new Error(message);
      }
    },

    /* =========================
       Enrollment
    ========================= */

    getEnrolledStudents: (assessmentId) => {
      const rosterAssessmentId = String(assessmentId);
      const isCurrent = () => get().rosterAssessmentId === rosterAssessmentId;
      return request("Failed to fetch enrolled students", async () => {
        const response = await fetchEnrolledStudentsApi(assessmentId);
        const enrolledStudents = Array.isArray(response.data?.data)
          ? response.data.data.filter(Boolean)
          : [];
        return { enrolledStudents, result: enrolledStudents };
      }, { isCurrent, reset: isCurrent() ? {} : { rosterAssessmentId, enrolledStudents: [] } });
    },

    enrollStudent: (assessmentId, email) =>
      request("Failed to enroll student", async () => {
        await enrollStudentApi(assessmentId, email);
      }),

    unenrollStudent: (assessmentId, studentId) =>
      request("Failed to unenroll student", async () => {
        await unenrollStudentApi(assessmentId, studentId);
        if (get().rosterAssessmentId !== String(assessmentId)) return {};
        return { enrolledStudents: get().enrolledStudents.filter((s) => s.id !== studentId) };
      }),

    /* =========================
       AI Preview
    ========================= */

    fetchPreviewQuestions: async (assessmentId, language) => {
      const { data } = await fetchPreviewQuestionsApi(assessmentId, language);
      set({ pageCoverageWarning: data.pageCoverage?.warning || null });
      return data.questions;
    },

    getAIPrompt: async (assessmentId, language) => {
      try {
        return (await fetchAIPromptApi(assessmentId, language)).data.data;
      } catch (error) {
        throw new Error(getErrorMessage(error, "Failed to load AI prompt"));
      }
    },
  };
});

export default useAssessmentStore;
