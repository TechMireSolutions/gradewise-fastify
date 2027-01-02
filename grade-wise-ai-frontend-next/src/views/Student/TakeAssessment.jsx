"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { LoadingSpinner, Modal } from "@/components/ui";
import { getExamTranslation, getTextDirection } from "@/utils/translations.js";
import { createDefaultByok } from "@/utils/gradingProviders.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useTakeAssessment from "./hooks/useTakeAssessment.js";
import ExamLanguageSelector from "./components/exam/ExamLanguageSelector.jsx";
import ExamTimerAnnouncer from "./components/exam/ExamTimerAnnouncer.jsx";
import ExamHeader from "./components/exam/ExamHeader.jsx";
import ExamQuestionCard from "./components/exam/ExamQuestionCard.jsx";
import ExamPassage from "./components/exam/ExamPassage.jsx";
import ExamNavigation from "./components/exam/ExamNavigation.jsx";
import ByokGradingSettings from "./components/exam/ByokGradingSettings.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";

export default function TakeAssessment() {
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const {
    assessment,
    assessmentQuestions,
    currentQuestion,
    currentPassage,
    currentQuestionIndex,
    timeRemaining,
    loading,
    isSubmitting,
    isSubmitted,
    isResultHidden,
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
  } = useTakeAssessment();

  const t = (key) => getExamTranslation(selectedLanguage, key);
  const textDirection = getTextDirection(selectedLanguage);
  const modalText = { ...textDirection, closeLabel: t("closeDialog"), loadingText: t("processing") };

  if (loading && !hasStarted) {
    return (
      <MainLandmark {...textDirection} className="flex min-h-dvh items-center justify-center p-4">
        <div className="flex flex-col items-center justify-center gap-4 py-32">
          <LoadingSpinner size="lg" />
          <div role="status" className="text-center">
            <p className="text-xl font-semibold text-foreground">{t("loading")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("prepare")}</p>
          </div>
        </div>
      </MainLandmark>
    );
  }

  return (
    <MainLandmark className={cn("min-h-dvh", isQuranic && "font-quran")} {...textDirection}>
      {/* Pre-Exam Language Selection */}
      {!hasStarted && (
        <ExamLanguageSelector
          assessment={assessment}
          selectedLanguage={selectedLanguage}
          onLanguageChange={setSelectedLanguage}
          onStart={handleStart}
          loading={loading}
        >
          {!assessment?.instituteId && (
            <ByokGradingSettings
              value={gradingByok}
              onChange={setGradingByok}
              error={byokError}
              mode={studentByokMode}
              hasSavedKey={hasSavedGeminiKey}
              language={selectedLanguage}
              onSavedKeyCleared={() => setGradingByok(createDefaultByok())}
            />
          )}
        </ExamLanguageSelector>
      )}

      {/* Active Exam Running */}
      {hasStarted && !isSubmitted && currentQuestion && (
        <div className="min-h-dvh flex flex-col">
          <h1 className="sr-only">{assessment?.title || t("assessmentSession")}</h1>
          <ExamTimerAnnouncer
            timeRemaining={timeRemaining}
            language={selectedLanguage}
          />
          <ExamHeader
            timeRemaining={timeRemaining}
            formatTime={formatTime}
            currentIndex={currentQuestionIndex}
            totalQuestions={assessmentQuestions.length}
            answeredCount={answeredCount}
            questions={assessmentQuestions}
            onSelectQuestion={goToQuestion}
            isQuestionAnswered={isQuestionAnswered}
            isWide={Boolean(currentPassage)}
          />

          <div
            className={cn(
              "flex-1 flex flex-col p-4 pb-0 sm:pb-6",
              // A passage must not move when the next question is taller or shorter.
              currentPassage
                ? "mx-auto w-full max-w-4xl gap-4 lg:grid lg:max-w-7xl lg:grid-cols-2 lg:items-start lg:gap-6"
                : "justify-between sm:justify-start sm:pt-8"
            )}
          >
            {currentPassage && (
              <ExamPassage key={currentPassage.position} passage={currentPassage} questions={assessmentQuestions} language={selectedLanguage} />
            )}
            <div className="w-full min-w-0 max-w-4xl mx-auto space-y-6 flex-1 sm:flex-none flex flex-col justify-between">
              <ExamQuestionCard
                question={currentQuestion}
                number={currentQuestionIndex + 1}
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
          <div className={cn(card, "p-5 sm:p-8 text-center max-w-xl w-full space-y-4")}>
            <h1 className="text-2xl font-semibold text-foreground text-balance">
              {t("submittedTitle")}
            </h1>
            <p className="text-muted-foreground text-pretty">
              {t(isResultHidden ? "submittedHidden" : "submittedMsg")}
            </p>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      <Modal
        isOpen={confirmSubmitOpen && hasStarted && !isSubmitted}
        onClose={() => setConfirmSubmitOpen(false)}
        type={unansweredCount > 0 ? "warning" : "info"}
        title={t("confirmSubmitTitle")}
        confirmText={t("confirmSubmit")}
        cancelText={t("reviewAnswers")}
        loading={isSubmitting}
        {...modalText}
        onConfirm={() => {
          setConfirmSubmitOpen(false);
          return handleSubmit();
        }}
      >
        <div className="space-y-2">
          <p>{t("confirmSubmitMessage")}</p>
          <p className="font-semibold text-foreground tabular-nums">
            {t("answered")}: {answeredCount} / {assessmentQuestions.length}
          </p>
          {unansweredCount > 0 && (
            <p className="text-amber-700 dark:text-amber-400 font-semibold tabular-nums">
              {unansweredCount} {t("unansweredWarning")}
            </p>
          )}
        </div>
      </Modal>

      {/* General Error / Notice Modal */}
      <NoticeModal modal={modal} onClose={closeModal} {...modalText} />
    </MainLandmark>
  );
}
