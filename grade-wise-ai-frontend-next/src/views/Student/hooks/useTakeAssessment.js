"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useByokPolicy,
  useStudentGeminiKeyStatus,
} from "@/hooks/useByokPolicy.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import toast from "react-hot-toast";
import useModal from "@/hooks/useModal.js";
import { isRTLLanguage, isQuranicLanguage } from "@/utils/translations.js";
import {
  buildByokPayload,
  createDefaultByok,
  getByokRequirementError,
  validateByok,
} from "@/utils/gradingProviders.js";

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
    hasStarted,
    clearError,
  } = useStudentAssessmentStore();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const { modal, showModal, closeModal } = useModal();
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  const [gradingByok, setGradingByokState] = useState(() => createDefaultByok());
  const [byokError, setByokError] = useState(null);
  const hasAutoSubmittedRef = useRef(false);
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
  const studentByokMode = byokPolicy?.student ?? "optional";

  const { data: savedKeyStatusData } = useStudentGeminiKeyStatus();
  const hasSavedGeminiKey = Boolean(savedKeyStatusData?.hasGeminiApiKey);

  const isQuranic = isQuranicLanguage(selectedLanguage);

  const setGradingByok = useCallback((next) => {
    setGradingByokState(next);
    setByokError(validateByok(next));
  }, []);

  useEffect(() => {
    if (hasStarted) {
      hasAutoSubmittedRef.current = false;
      setIsRTL(isRTLLanguage(selectedLanguage));
    }
  }, [hasStarted, selectedLanguage]);

  const handleStart = async () => {
    if (byokPolicyLoading || !byokPolicy) {
      toast.error("Checking Gemini API key requirements. Please try again.");
      return;
    }
    if (studentByokMode !== "disabled") {
      const requirementError = getByokRequirementError(
        gradingByok,
        studentByokMode,
        hasSavedGeminiKey
      );
      if (requirementError) {
        setByokError(requirementError);
        toast.error(requirementError);
        return;
      }
    }
    try {
      await startAssessment(assessmentId, selectedLanguage);
      setSelectedLanguage(useStudentAssessmentStore.getState().language);
      toast.success("Assessment started!");
    } catch (err) {
      clearError();
      toast.error(err.message || "Failed to start assessment");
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
        : getByokRequirementError(gradingByok, studentByokMode, hasSavedGeminiKey);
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
      await submitAssessment(assessmentId, byok);
      setGradingByokState((prev) => ({ ...prev, apiKey: "" }));
      setByokError(null);
      const pendingCount =
        useStudentAssessmentStore.getState().submission?.pendingGradingCount ?? 0;
      toast.success(
        pendingCount > 0
          ? `Submitted! ${pendingCount} written answer(s) are still being graded, so your score may change.`
          : "Submitted successfully!"
      );
      router.replace("/student/dashboard");
    } catch (err) {
      clearError();
      toast.error(err.message || "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    isSubmitted,
    gradingByok,
    studentByokMode,
    hasSavedGeminiKey,
    submitAssessment,
    assessmentId,
    router,
    clearError,
  ]);

  // Overall Exam Timer — counts down to the server deadline
  useEffect(() => {
    if (!hasStarted || isSubmitted) return;
    const timer = setInterval(tickTimer, 1000);
    return () => clearInterval(timer);
  }, [hasStarted, isSubmitted, tickTimer]);

  // Auto-submit once when the overall timer reaches 0
  useEffect(() => {
    if (!hasStarted || isSubmitted || timeRemaining > 0 || hasAutoSubmittedRef.current) {
      return;
    }
    hasAutoSubmittedRef.current = true;
    handleSubmit({ auto: true });
  }, [hasStarted, isSubmitted, timeRemaining, handleSubmit]);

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
    setCurrentQuestionIndex((i) => i + 1);
  }, [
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
    const rawType = String(question.question_type || question.questionType || "").toLowerCase();
    if (rawType === "matching") {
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
      showModal("error", "Error", error);
      clearError();
    }
  }, [error, clearError, showModal]);

  const formatTime = (s) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

  return {
    assessmentId,
    assessmentQuestions,
    currentQuestion,
    currentQuestionIndex,
    timeRemaining,
    questionTimeLeft,
    loading,
    isSubmitting,
    isSubmitted,
    hasStarted,
    selectedLanguage,
    setSelectedLanguage,
    gradingByok,
    setGradingByok,
    hasSavedGeminiKey,
    byokError,
    byokPolicy,
    byokPolicyLoading,
    isRTL,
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
