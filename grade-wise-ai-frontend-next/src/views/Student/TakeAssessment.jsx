"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { LoadingSpinner, Modal } from "@/components/ui";
import { getExamTranslation } from "@/utils/translations.js";
import { createDefaultByok } from "@/utils/gradingProviders.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useTakeAssessment from "./hooks/useTakeAssessment.js";
import ExamLanguageSelector from "./components/exam/ExamLanguageSelector.jsx";
import ExamHeader from "./components/exam/ExamHeader.jsx";
import ExamQuestionCard from "./components/exam/ExamQuestionCard.jsx";
import ExamNavigation from "./components/exam/ExamNavigation.jsx";
import ByokGradingSettings from "./components/exam/ByokGradingSettings.jsx";

export default function TakeAssessment() {
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const {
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
  } = useTakeAssessment();

  if (loading && !hasStarted) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <div className="flex flex-col items-center justify-center gap-4 py-32">
          <div className="rounded-full border border-indigo-500/20 bg-indigo-500/10 p-4">
            <LoadingSpinner size="lg" type="spinner" color="blue" />
          </div>
          <p className="text-xl font-bold text-foreground">
            {getExamTranslation(selectedLanguage, "loading")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <MainLandmark className={cn("min-h-dvh", isQuranic && "font-quran")} dir={isRTL ? "rtl" : "ltr"}>
      {/* Pre-Exam Language Selection */}
      {!hasStarted && (
        <ExamLanguageSelector
          selectedLanguage={selectedLanguage}
          onLanguageChange={setSelectedLanguage}
          onStart={handleStart}
          loading={loading}
        >
          <ByokGradingSettings
            value={gradingByok}
            onChange={setGradingByok}
            error={byokError}
            mode={byokPolicyLoading ? null : byokPolicy?.student ?? "optional"}
            hasSavedKey={hasSavedGeminiKey}
            onSavedKeyCleared={() => setGradingByok(createDefaultByok())}
          />
        </ExamLanguageSelector>
      )}

      {/* Active Exam Running */}
      {hasStarted && !isSubmitted && currentQuestion && (
        <div className="min-h-dvh flex flex-col">
          <ExamHeader
            questionTimeLeft={questionTimeLeft}
            timeRemaining={timeRemaining}
            formatTime={formatTime}
            currentIndex={currentQuestionIndex}
            totalQuestions={assessmentQuestions.length}
            answeredCount={answeredCount}
            questions={assessmentQuestions}
            onSelectQuestion={goToQuestion}
            isQuestionAnswered={isQuestionAnswered}
          />

          <div className="flex-1 flex flex-col justify-between sm:justify-center p-4 pb-0 sm:pb-6">
            <div className="w-full max-w-4xl mx-auto space-y-6 flex-1 sm:flex-none flex flex-col justify-between">
              <ExamQuestionCard
                question={currentQuestion}
                onAnswer={handleAnswer}
              />

              <ExamNavigation
                currentIndex={currentQuestionIndex}
                totalQuestions={assessmentQuestions.length}
                onPrevious={goPrevious}
                onNext={goNext}
                onSubmit={() => setConfirmSubmitOpen(true)}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
        </div>
      )}

      {/* Submitted Screen */}
      {isSubmitted && (
        <div className="min-h-dvh flex items-center justify-center p-4">
          <div className={cn(card, "p-5 sm:p-8 text-center max-w-xl w-full space-y-4 shadow-2xl")}>
            <h1 className="text-2xl font-bold text-foreground text-balance">
              {getExamTranslation(selectedLanguage, "submittedTitle")}
            </h1>
            <p className="text-muted-foreground text-pretty">
              {getExamTranslation(selectedLanguage, "submittedMsg")}
            </p>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      <Modal
        isOpen={confirmSubmitOpen && hasStarted && !isSubmitted}
        onClose={() => setConfirmSubmitOpen(false)}
        type={unansweredCount > 0 ? "warning" : "info"}
        title={getExamTranslation(selectedLanguage, "confirmSubmitTitle")}
        confirmText={getExamTranslation(selectedLanguage, "confirmSubmit")}
        cancelText={getExamTranslation(selectedLanguage, "reviewAnswers")}
        loading={isSubmitting}
        onConfirm={() => {
          setConfirmSubmitOpen(false);
          return handleSubmit();
        }}
      >
        <div className="space-y-2">
          <p>{getExamTranslation(selectedLanguage, "confirmSubmitMessage")}</p>
          <p className="font-semibold text-foreground tabular-nums">
            {getExamTranslation(selectedLanguage, "answered")}: {answeredCount} / {assessmentQuestions.length}
          </p>
          {unansweredCount > 0 && (
            <p className="text-amber-700 dark:text-amber-400 font-semibold tabular-nums">
              {unansweredCount} {getExamTranslation(selectedLanguage, "unansweredWarning")}
            </p>
          )}
        </div>
      </Modal>

      {/* General Error / Notice Modal */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        message={modal.message}
      />
    </MainLandmark>
  );
}
