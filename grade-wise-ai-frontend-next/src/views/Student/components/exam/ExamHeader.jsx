"use client";

import { useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { examBar, focusRing, statusTone, shape } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";

export default function ExamHeader({
  questionTimeLeft = 0,
  timeRemaining = 0,
  formatTime,
  currentIndex = 0,
  totalQuestions = 0,
  answeredCount = 0,
  questions = [],
  onSelectQuestion,
  isQuestionAnswered,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const sessionLabel = getExamTranslation(language, "assessmentSession");
  const qTimeLabel = getExamTranslation(language, "qTime");
  const totalLabel = getExamTranslation(language, "total");
  const questionLabel = getExamTranslation(language, "question");
  const ofLabel = getExamTranslation(language, "of");
  const answeredLabel = getExamTranslation(language, "answered");
  const unansweredLabel = getExamTranslation(language, "unanswered");
  const navLabel = getExamTranslation(language, "questionNavLabel");
  const [jumpOpen, setJumpOpen] = useState(false);

  const progressPct =
    totalQuestions > 0 ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100)) : 0;

  const examTimeTone =
    timeRemaining <= 60 ? statusTone.danger : timeRemaining <= 300 ? statusTone.warning : statusTone.neutral;

  return (
    <header className={examBar}>
      <div className="mx-auto max-w-7xl px-3 sm:px-4 py-3 space-y-2.5">
        {/* Top Row: session + progress + timers */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="hidden sm:inline font-semibold text-xs text-foreground uppercase tracking-wider">
              {sessionLabel}
            </span>
            {totalQuestions > 0 &&
              (totalQuestions > 1 && onSelectQuestion ? (
                <>
                  <button
                    type="button"
                    onClick={() => setJumpOpen((v) => !v)}
                    aria-expanded={jumpOpen}
                    aria-controls="exam-question-jump-nav"
                    className={cn(
                      "sm:hidden min-h-11 px-3 inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer",
                      statusTone.info,
                      shape.pill,
                      focusRing
                    )}
                  >
                    <span>
                      {questionLabel} {currentIndex + 1} {ofLabel} {totalQuestions}
                    </span>
                    <FaChevronDown
                      aria-hidden="true"
                      className={cn(
                        "w-3 h-3 transition-transform duration-150",
                        jumpOpen && "rotate-180"
                      )}
                    />
                  </button>
                  <span
                    className={cn(
                      "hidden sm:inline-flex px-2.5 py-1 items-center text-xs font-semibold tabular-nums",
                      statusTone.info,
                      shape.pill
                    )}
                  >
                    {questionLabel} {currentIndex + 1} {ofLabel} {totalQuestions}
                  </span>
                </>
              ) : (
                <span
                  className={cn(
                    "px-2.5 py-1 inline-flex items-center text-xs font-semibold tabular-nums",
                    statusTone.info,
                    shape.pill
                  )}
                >
                  {questionLabel} {currentIndex + 1} {ofLabel} {totalQuestions}
                </span>
              ))}
            {totalQuestions > 0 && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-xl border border-border bg-input text-xs font-medium text-muted-foreground tabular-nums">
                {answeredLabel}: {answeredCount}/{totalQuestions}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span
              role="timer"
              aria-live="off"
              className={cn(
                "px-3 py-1.5 inline-flex items-center font-mono tabular-nums text-xs font-semibold",
                questionTimeLeft <= 10 ? statusTone.danger : statusTone.neutral,
                shape.pill
              )}
            >
              {qTimeLabel}: {formatTime(questionTimeLeft)}
            </span>
            <span
              role="timer"
              aria-live="off"
              className={cn(
                "inline-flex items-center border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums",
                examTimeTone,
                shape.pill
              )}
            >
              {totalLabel}: {formatTime(timeRemaining)}
            </span>
          </div>
        </div>

        {/* Slim Progress Bar */}
        {totalQuestions > 0 && (
          <div
            role="progressbar"
            aria-label={`${answeredLabel}: ${answeredCount} ${ofLabel} ${totalQuestions}`}
            aria-valuemin={0}
            aria-valuemax={totalQuestions}
            aria-valuenow={answeredCount}
            className="h-1.5 w-full rounded-full bg-btn-secondary overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-600 to-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Scrollable Question Jump Strip */}
        {totalQuestions > 1 && onSelectQuestion && (
          <nav
            id="exam-question-jump-nav"
            aria-label={navLabel}
            className={cn(
              "items-center gap-1.5 overflow-x-auto pb-0.5",
              jumpOpen ? "flex" : "hidden sm:flex"
            )}
          >
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = isQuestionAnswered ? isQuestionAnswered(q) : Boolean(q?.answer);
              return (
                <button
                  key={q?.id ?? idx}
                  type="button"
                  onClick={() => {
                    onSelectQuestion(idx);
                    setJumpOpen(false);
                  }}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`${questionLabel} ${idx + 1} (${isAnswered ? answeredLabel : unansweredLabel})`}
                  className={cn(
                    "relative shrink-0 min-h-11 min-w-11 px-2 rounded-xl border text-xs font-semibold tabular-nums transition duration-150 cursor-pointer flex items-center justify-center",
                    focusRing,
                    isCurrent
                      ? "border-indigo-500 bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                      : isAnswered
                        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
                        : "border-border bg-input text-muted-foreground hover:text-foreground hover:border-indigo-500/30"
                  )}
                >
                  <span>{idx + 1}</span>
                  {isAnswered && !isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 h-1 w-1 rounded-full bg-emerald-600 dark:bg-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
