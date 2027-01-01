"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useByokPolicy,
  useGeminiKeyStatus,
} from "@/hooks/useByokPolicy.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";
import toast from "react-hot-toast";
import { examToast } from "@/utils/examToast.js";
import { autoSubmitDelayMs, canRetrySubmit, formatTime } from "@/utils/examSession.js";
import useModal from "@/hooks/useModal.js";
import { getExamTranslation, isQuranicLanguage } from "@/utils/translations.js";
import {
  buildByokPayload,
  createDefaultByok,
  getByokRequirementError,
  validateByok,
} from "@/utils/gradingProviders.js";
import { getResultsPath } from "@/utils/studentAssessments.js";
import { getQuestionType } from "@/utils/questionTypes.js";

const AUTO_SUBMIT_READY = { failedTries: 0, stopped: false };
const AUTO_SUBMIT_TOAST = { id: "exam-auto-submit" };

export default function useTakeAssessment() {
  const { assessmentId } = useParams();
  const router = useRouter();

  const {
    assessmentQuestions,
    timeRemaining,
    loading,
    error,
    startAssessment,
    updateAnswer,
    tickTimer,
    submitAssessment,
    isSubmitted,
    submission,
    hasStarted,
    clearError,
    reset,
  } = useStudentAssessmentStore();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const { modal, showModal, closeModal } = useModal();
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gradingByok, setGradingByokState] = useState(() => createDefaultByok());
  const [byokError, setByokError] = useState(null);
  const [autoSubmit, setAutoSubmit] = useState(AUTO_SUBMIT_READY);
  const {
    data: byokPolicyData,
    isLoading: byokPolicyLoading,
    isError: byokPolicyError,
  } = useByokPolicy();
  // If the policy lookup itself fails, keep the exam usable; the server still
  // enforces the policy on submission.
  const byokPolicy =
    byokPolicyData ??
    (byokPolicyError ? { instructor: "optional", student: "optional" } : null);
  const { data: savedKeyStatusData } = useGeminiKeyStatus("student");
  const hasSavedGeminiKey = Boolean(savedKeyStatusData?.hasGeminiApiKey);

  const isQuranic = isQuranicLanguage(selectedLanguage);

  const setGradingByok = useCallback((next) => {
    setGradingByokState(next);
    setByokError(validateByok(next, selectedLanguage));
  }, [selectedLanguage]);

  const assessment = useStudentAnalyticsStore((state) =>
    state.assessments.find((item) => String(item.id) === String(assessmentId))
  );
  const fetchAssessments = useStudentAnalyticsStore((state) => state.fetchAssessments);
  const isAssessmentLoading = useStudentAnalyticsStore((state) => !state.hasLoaded && !state.error);
  // An institute pays for grading with its own key, so its students never bring one.
  const studentByokMode = assessment?.instituteId
    ? "disabled"
    : byokPolicyLoading || (!assessment && isAssessmentLoading)
      ? null
      : (byokPolicy?.student ?? "optional");
  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  // The store outlives this page, so clear it on leaving or the next exam would
  // open on this one's questions. Unsent answers stay in the saved draft.
  useEffect(() => reset, [assessmentId, reset]);

  useEffect(() => {
    if (hasStarted) setAutoSubmit(AUTO_SUBMIT_READY);
  }, [hasStarted]);

  const handleStart = async () => {
    if (studentByokMode === null) {
      examToast("error", selectedLanguage, "keyChecking");
      return;
    }
    if (studentByokMode !== "disabled") {
      const requirementError = getByokRequirementError(
        gradingByok,
        studentByokMode,
        hasSavedGeminiKey,
        selectedLanguage
      );
      if (requirementError) {
        setByokError(requirementError);
        toast.error(requirementError);
        return;
      }
    }
    try {
      const started = await startAssessment(assessmentId, selectedLanguage);
      if (!started) return;
      setSelectedLanguage(useStudentAssessmentStore.getState().language);
      examToast("success", useStudentAssessmentStore.getState().language, "examStarted");
    } catch (err) {
      clearError();
      toast.error(err.message || getExamTranslation(selectedLanguage, "startFailed"));
    }
  };

  const handleSubmit = useCallback(async (options = {}) => {
    if (isSubmitting || isSubmitted) return;
    const isAutoSubmit = Boolean(
      options && typeof options === "object" && options.auto === true
    );
    const validationError =
      studentByokMode === "disabled"
        ? null
        : getByokRequirementError(gradingByok, studentByokMode, hasSavedGeminiKey, selectedLanguage);
    if (validationError && !isAutoSubmit) {
      setByokError(validationError);
      toast.error(validationError);
      return;
    }

    // On timer auto-submit an invalid/partial optional BYOK setup falls back
    // to the platform grader instead of blocking the submission.
    const byok =
      studentByokMode === "disabled" || validationError
        ? undefined
        : buildByokPayload(gradingByok);
    setIsSubmitting(true);
    try {
      const stillOnExam = await submitAssessment(assessmentId, byok);
      if (!stillOnExam) {
        examToast("success", selectedLanguage, "submitted");
        return;
      }
      toast.dismiss(AUTO_SUBMIT_TOAST.id);
      setGradingByokState((prev) => ({ ...prev, apiKey: "" }));
      setByokError(null);
      const { submission: reply, attemptId } = useStudentAssessmentStore.getState();
      if (reply?.isResultHidden) {
        examToast("success", selectedLanguage, "submittedHidden");
        router.replace("/student/dashboard");
        return;
      }
      const pendingCount = reply?.pendingGradingCount ?? 0;
      examToast("success", selectedLanguage, pendingCount > 0 ? "submittedPending" : "submitted", {
        count: pendingCount,
      });
      router.replace(getResultsPath(attemptId));
    } catch (err) {
      const willRetry = isAutoSubmit && canRetrySubmit(err);
      if (isAutoSubmit) {
        setAutoSubmit((prev) => ({ failedTries: prev.failedTries + 1, stopped: !willRetry }));
      }
      toast.error(
        willRetry
          ? getExamTranslation(selectedLanguage, "submitRetry")
          : err.message || getExamTranslation(selectedLanguage, "submitFailed"),
        isAutoSubmit ? { ...AUTO_SUBMIT_TOAST, duration: willRetry ? 15_000 : undefined } : undefined
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    isSubmitted,
    gradingByok,
    studentByokMode,
    hasSavedGeminiKey,
    selectedLanguage,
    submitAssessment,
    assessmentId,
    router,
  ]);

  // Overall Exam Timer — counts down to the server deadline
  useEffect(() => {
    if (!hasStarted || isSubmitted) return;
    const timer = setInterval(tickTimer, 1000);
    return () => clearInterval(timer);
  }, [hasStarted, isSubmitted, tickTimer]);

  // Auto-submit when the overall timer reaches 0, and keep trying until the
  // server accepts or refuses the exam.
  useEffect(() => {
    if (!hasStarted || isSubmitted || isSubmitting || timeRemaining > 0 || autoSubmit.stopped) {
      return;
    }
    const timer = setTimeout(
      () => handleSubmit({ auto: true }),
      autoSubmitDelayMs(autoSubmit.failedTries)
    );
    return () => clearTimeout(timer);
  }, [hasStarted, isSubmitted, isSubmitting, timeRemaining, autoSubmit, handleSubmit]);

  const currentQuestion = assessmentQuestions[currentQuestionIndex];
  const perQuestionTime =
    currentQuestion?.duration_per_question || currentQuestion?.durationPerQuestion || 30;
  const [questionTimeLeft, setQuestionTimeLeft] = useState(perQuestionTime);

  useEffect(() => {
    setQuestionTimeLeft(perQuestionTime);
  }, [currentQuestionIndex, perQuestionTime]);

  // Question Timer — single interval per active question, pure state updater
  useEffect(() => {
    if (!hasStarted || isSubmitted) return;
    const timer = setInterval(() => {
      setQuestionTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [hasStarted, isSubmitted, currentQuestionIndex]);

  // Auto-advance when the active question timer reaches 0
  useEffect(() => {
    if (
      !hasStarted ||
      isSubmitted ||
      questionTimeLeft !== 0 ||
      currentQuestionIndex >= assessmentQuestions.length - 1
    ) {
      return;
    }
    setCurrentQuestionIndex(currentQuestionIndex + 1);
    examToast("notice", selectedLanguage, "questionTimeUp", { number: currentQuestionIndex + 2 });
  }, [
    selectedLanguage,
    hasStarted,
    isSubmitted,
    questionTimeLeft,
    currentQuestionIndex,
    assessmentQuestions.length,
  ]);

  const goToQuestion = useCallback(
    (index) => {
      if (assessmentQuestions.length === 0) return;
      const clamped = Math.max(0, Math.min(index, assessmentQuestions.length - 1));
      setCurrentQuestionIndex(clamped);
    },
    [assessmentQuestions.length]
  );

  const isQuestionAnswered = useCallback((question) => {
    if (!question) return false;
    const raw = question.answer;
    if (raw === null || raw === undefined) return false;
    const str = String(raw).trim();
    if (!str) return false;
    if (getQuestionType(question) === "matching") {
      try {
        const parsed = JSON.parse(str);
        if (Array.isArray(parsed)) return parsed.length > 0;
        if (parsed && typeof parsed === "object") return Object.keys(parsed).length > 0;
      } catch {
        return true;
      }
    }
    return true;
  }, []);

  const answeredCount = assessmentQuestions.reduce(
    (count, q) => count + (isQuestionAnswered(q) ? 1 : 0),
    0
  );
  const unansweredCount = Math.max(0, assessmentQuestions.length - answeredCount);

  const goPrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((i) => i - 1);
    }
  };

  const goNext = () => {
    if (currentQuestionIndex < assessmentQuestions.length - 1) {
      setCurrentQuestionIndex((i) => i + 1);
    }
  };

  const handleAnswer = (qid, answer) => {
    updateAnswer(qid, answer);
  };

  useEffect(() => {
    if (error) {
      showModal("error", getExamTranslation(selectedLanguage, "errorTitle"), error);
      clearError();
    }
  }, [error, clearError, showModal, selectedLanguage]);

  return {
    assessment,
    assessmentQuestions,
    currentQuestion,
    currentQuestionIndex,
    timeRemaining,
    questionTimeLeft,
    loading,
    isSubmitting,
    isSubmitted,
    isResultHidden: Boolean(submission?.isResultHidden),
    hasStarted,
    selectedLanguage,
    setSelectedLanguage,
    gradingByok,
    setGradingByok,
    hasSavedGeminiKey,
    byokError,
    studentByokMode,
    isQuranic,
    formatTime,
    handleStart,
    handleSubmit,
    handleAnswer,
    goPrevious,
    goNext,
    goToQuestion,
    isQuestionAnswered,
    answeredCount,
    unansweredCount,
    modal,
    closeModal,
  };
}
