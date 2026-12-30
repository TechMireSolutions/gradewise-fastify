import { create } from "zustand";
import {
  startAssessmentApi,
  getAssessmentStatusApi,
  submitAssessmentApi,
  getSubmissionDetailsApi,
} from "./api.js";
import { mapQuestionsWithParsedOptions } from "@/utils/parseQuestionOptions.js";

const useStudentAssessmentStore = create((set, get) => ({
  assessmentQuestions: [],
  timeRemaining: 0,
  loading: false,
  error: null,
  isSubmitted: false,
  submission: null,
  attemptId: null,
  language: "en",
  hasStarted: false,

  /* =========================
     Start Assessment
  ========================= */

  startAssessment: async (assessmentId, language = "en") => {
    set({ loading: true, error: null });

    try {
      const response = await startAssessmentApi(assessmentId, { language });

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      let { questions, duration, durationSeconds, attemptId, status } = response.data.data;

      if (status === "generating" && attemptId) {
        for (let i = 0; i < 60; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          const statusResponse = await getAssessmentStatusApi(assessmentId, attemptId);
          const payload = statusResponse.data.data;
          if (payload.status === "failed") {
            throw new Error(
              "Question generation failed. Please try starting the assessment again."
            );
          }
          if (payload.status === "ready") {
            questions = payload.questions;
            durationSeconds = payload.durationSeconds;
            duration = payload.duration;
            status = "pending";
            break;
          }
        }
      }

      if (!questions?.length) {
        throw new Error("Questions are still being generated. Please try again shortly.");
      }

      const parsedQuestions = mapQuestionsWithParsedOptions(questions).map((q) => ({
        ...q,
        answer: null,
      }));

      const summedSeconds = parsedQuestions.reduce((sum, q) => {
        const perQuestion = Number(q.durationPerQuestion ?? q.duration_per_question);
        return sum + (Number.isFinite(perQuestion) && perQuestion > 0 ? perQuestion : 60);
      }, 0);
      const initialSeconds =
        Number.isFinite(Number(durationSeconds)) && Number(durationSeconds) > 0
          ? Number(durationSeconds)
          : summedSeconds > 0
            ? summedSeconds
            : (duration || 15) * 60;

      set({
        assessmentQuestions: parsedQuestions,
        timeRemaining: initialSeconds,
        isSubmitted: false,
        attemptId,
        language,
        hasStarted: true,
        loading: false,
      });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to start assessment";
      set({
        error: message,
        loading: false,
        hasStarted: false,
      });
      throw error instanceof Error ? error : new Error(message);
    }
  },

  /* =========================
     Update Answer
  ========================= */

  updateAnswer: (questionId, answer) => {
    set((state) => ({
      assessmentQuestions: state.assessmentQuestions.map((q) =>
        q.id === questionId ? { ...q, answer } : q
      ),
    }));
  },

  /* =========================
     Submit Assessment
  ========================= */

  submitAssessment: async (assessmentId, byok) => {
    const { attemptId, hasStarted, language, assessmentQuestions } = get();

    if (!hasStarted || !attemptId) {
      const message = "Assessment not started";
      set({ error: message });
      throw new Error(message);
    }

    set({ loading: true, error: null });

    try {
      const answers = assessmentQuestions.map((q) => ({
        questionId: q.id,
        answer:
          q.answer == null
            ? ""
            : typeof q.answer === "string"
              ? q.answer
              : String(q.answer),
      }));

      const payload = {
        attemptId,
        answers,
        language,
      };
      // Optional ephemeral BYOK is passed straight through this call only —
      // never stored in Zustand state, localStorage, or sessionStorage.
      if (byok) payload.byok = byok;

      const response = await submitAssessmentApi(assessmentId, payload);

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      set({
        isSubmitted: true,
        submission: response.data.data,
        loading: false,
      });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to submit assessment";
      set({
        error: message,
        loading: false,
      });
      throw error instanceof Error ? error : new Error(message);
    }
  },

  /* =========================
     Submission Details
  ========================= */

  getSubmissionDetails: async (submissionId) => {
    set({ loading: true, error: null, submission: null });

    try {
      const response = await getSubmissionDetailsApi(submissionId);

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      set({ submission: response.data.data, loading: false });
    } catch (error) {
      set({
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to load submission details",
        loading: false,
      });
    }
  },

  /* =========================
     Utilities
  ========================= */

  clearError: () => set({ error: null }),

  reset: () =>
    set({
      assessmentQuestions: [],
      timeRemaining: 0,
      loading: false,
      error: null,
      isSubmitted: false,
      submission: null,
      attemptId: null,
      hasStarted: false,
    }),
}));

export default useStudentAssessmentStore;
