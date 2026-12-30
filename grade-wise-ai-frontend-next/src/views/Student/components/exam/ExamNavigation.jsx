"use client";

import { Button } from "@/components/ui";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";

export default function ExamNavigation({
  currentIndex,
  totalQuestions,
  onPrevious,
  onNext,
  onSubmit,
  isSubmitting,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const isLastQuestion = currentIndex >= totalQuestions - 1;

  const prevText = getExamTranslation(language, "previousQuestion");
  const nextText = getExamTranslation(language, "nextQuestion");
  const submitText = getExamTranslation(language, "submitExam");
  const submittingText = getExamTranslation(language, "submittingExam");

  return (
    <div className="sticky bottom-0 z-30 -mx-4 flex items-center justify-between gap-3 border-t border-border bg-nav/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:pt-2 sm:backdrop-blur-none">
      <Button
        type="button"
        variant="secondary"
        onClick={onPrevious}
        disabled={currentIndex === 0 || isSubmitting}
        className="flex-1 sm:flex-none min-h-11"
      >
        {prevText}
      </Button>

      {totalQuestions > 0 && (
        <span className="hidden sm:inline-block text-xs font-semibold text-muted-foreground tabular-nums">
          {currentIndex + 1} / {totalQuestions}
        </span>
      )}

      {isLastQuestion ? (
        <Button
          type="button"
          variant="success"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="flex-1 sm:flex-none px-6 font-bold min-h-11"
        >
          {isSubmitting ? submittingText : submitText}
        </Button>
      ) : (
        <Button
          type="button"
          variant="primary"
          onClick={onNext}
          disabled={isSubmitting}
          className="flex-1 sm:flex-none min-h-11"
        >
          {nextText}
        </Button>
      )}
    </div>
  );
}
