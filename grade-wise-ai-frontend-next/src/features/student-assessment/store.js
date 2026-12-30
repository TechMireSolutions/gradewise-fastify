import { create } from "zustand";
import {
  startAssessmentApi,
  getAssessmentStatusApi,
  submitAssessmentApi,
  getSubmissionDetailsApi,
} from "./api.js";
import { mapQuestionsWithParsedOptions } from "@/utils/parseQuestionOptions.js";
import {
  clearExamDraft,
  pruneExamDrafts,
  resolveRemainingSeconds,
  restoreExamDraft,
  saveExamDraft,
  secondsUntil,
} from "@/utils/examSession.js";

/**
 * Increases on every reset. Requests remember the value they started with, so
 * one that finishes after the student left cannot bring that exam back.
 */
let examSessionId = 0;

const useStudentAssessmentStore = create((set, get) => ({
  assessmentQuestions: [],
  timeRemaining: 0,
  deadlineAt: null,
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

  /** Resolves to false when the student left the exam before it was ready. */
  startAssessment: async (assessmentId, language = "en") => {
    const sessionId = examSessionId;
    set({ loading: true, error: null });

    try {
      const response = await startAssessmentApi(assessmentId, { language });

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      let session = response.data.data;
      const { attemptId, status } = session;

      if (status === "generating" && attemptId) {
        for (let i = 0; i < 60; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          if (sessionId !== examSessionId) return false;
          const statusResponse = await getAssessmentStatusApi(assessmentId, attemptId);
          const payload = statusResponse.data.data;
          if (payload.status === "failed") {
            throw new Error(
              "Question generation failed. Please try starting the assessment again."
            );
          }
          if (payload.status === "ready") {
            session = payload;
            break;
          }
        }
      }

      if (sessionId !== examSessionId) return false;

      if (!session.questions?.length) {
        throw new Error("Questions are still being generated. Please try again shortly.");
      }

      pruneExamDrafts();
      const parsedQuestions = restoreExamDraft(
        attemptId,
        mapQuestionsWithParsedOptions(session.questions).map((q) => ({ ...q, answer: null }))
      );

      const remainingSeconds = resolveRemainingSeconds(session, parsedQuestions);

      set({
        assessmentQuestions: parsedQuestions,
        timeRemaining: remainingSeconds,
        deadlineAt: Date.now() + remainingSeconds * 1000,
        isSubmitted: false,
        attemptId,
        // A resumed attempt keeps the language it was generated in.
        language: session.language || language,
        hasStarted: true,
        loading: false,
      });
      return true;
    } catch (error) {
      if (sessionId !== examSessionId) return false;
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
    const { attemptId, assessmentQuestions } = get();
    saveExamDraft(attemptId, assessmentQuestions);
  },

  tickTimer: () =>
    set((state) => {
      const next = secondsUntil(state.deadlineAt ?? 0);
      return next === state.timeRemaining ? state : { timeRemaining: next };
    }),

  /* =========================
     Submit Assessment
  ========================= */

  /** Resolves to false when the student left the exam while it was submitting. */
  submitAssessment: async (assessmentId, byok) => {
    const sessionId = examSessionId;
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

      clearExamDraft(attemptId);
      if (sessionId !== examSessionId) return false;
      set({
        isSubmitted: true,
        submission: response.data.data,
        loading: false,
      });
      return true;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to submit assessment";
      // The exam page reports the failure itself, so `error` stays unset.
      if (sessionId === examSessionId) set({ loading: false });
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

  reset: () => {
    examSessionId += 1;
    set({
      assessmentQuestions: [],
      timeRemaining: 0,
      deadlineAt: null,
      loading: false,
      error: null,
      isSubmitted: false,
      submission: null,
      attemptId: null,
      language: "en",
      hasStarted: false,
    });
  },
}));

export default useStudentAssessmentStore;
