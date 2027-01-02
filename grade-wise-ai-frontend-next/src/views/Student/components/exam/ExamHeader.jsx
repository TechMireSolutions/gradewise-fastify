"use client";

import { useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { examBar, focusRing, statusTone } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";

const WARN_SECONDS = 300;
const DANGER_SECONDS = 60;

/** The time has no box until it runs low, so that the change is seen. */
function getTimeTone(seconds) {
  if (seconds <= DANGER_SECONDS) return statusTone.danger;
  return seconds <= WARN_SECONDS ? statusTone.warning : "border-transparent text-foreground";
}

/** A number that opens its question. Ink fills the open one, and a dot marks those with an answer. */
function QuestionNumber({ number, isCurrent, isAnswered, label, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={isCurrent ? "step" : undefined}
      aria-label={label}
      className={cn(
        "relative flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border px-2 text-sm font-medium tabular-nums transition-colors duration-150",
        focusRing,
        isCurrent
          ? "border-primary bg-primary text-primary-foreground"
          : isAnswered
            ? "border-primary/50 bg-primary/8 text-primary hover:border-primary"
            : "border-border-strong text-secondary-foreground hover:border-primary hover:text-foreground"
      )}
    >
      {number}
      {isAnswered && (
        <span
          aria-hidden="true"
          className={cn("absolute bottom-1 size-1.5 rounded-full border-3", isCurrent ? "border-primary-foreground" : "border-primary")}
        />
      )}
    </button>
  );
}

/** What stays in view during an exam: where the student is, what is answered and the time left. `isWide` fits it to passages. */
export default function ExamHeader({
  timeRemaining = 0,
  formatTime,
  currentIndex = 0,
  totalQuestions = 0,
  answeredCount = 0,
  questions = [],
  onSelectQuestion,
  isQuestionAnswered,
  isWide = false,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const t = (key) => getExamTranslation(language, key);
  const [jumpOpen, setJumpOpen] = useState(false);

  const canJump = totalQuestions > 1 && Boolean(onSelectQuestion);
  const progressPct = totalQuestions > 0 ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100)) : 0;
  const position = `${t("question")} ${currentIndex + 1} ${t("of")} ${totalQuestions}`;

  return (
    <header className={cn(examBar, "px-4 py-2")}>
      <div className={cn("mx-auto max-w-4xl space-y-2", isWide && "lg:max-w-7xl")}>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-sm tabular-nums">
            {canJump && (
              <button
                type="button"
                onClick={() => setJumpOpen((v) => !v)}
                aria-expanded={jumpOpen}
                aria-controls="exam-question-jump-nav"
                className={cn(
                  "-ms-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 font-semibold text-foreground sm:hidden",
                  focusRing
                )}
              >
                {position}
                <FaChevronDown
                  aria-hidden="true"
                  className={cn("size-3 text-primary transition-transform duration-150", jumpOpen && "rotate-180")}
                />
              </button>
            )}
            {totalQuestions > 0 && (
              <>
                <span className={cn("font-semibold text-foreground", canJump && "hidden sm:inline")}>{position}</span>
                <span className="hidden text-muted-foreground sm:inline">
                  {t("answered")}: {answeredCount}/{totalQuestions}
                </span>
              </>
            )}
          </div>

          <span
            role="timer"
            aria-live="off"
            className={cn("inline-flex items-baseline gap-2 rounded-lg border px-2.5 py-1", getTimeTone(timeRemaining))}
          >
            <span className="text-sm">{t("timeLeft")}:</span>{" "}
            <span className="font-mono text-lg font-semibold tabular-nums">{formatTime(timeRemaining)}</span>
          </span>
        </div>

        {totalQuestions > 0 && (
          <div
            role="progressbar"
            aria-label={`${t("answered")}: ${answeredCount} ${t("of")} ${totalQuestions}`}
            aria-valuemin={0}
            aria-valuemax={totalQuestions}
            aria-valuenow={answeredCount}
            className="h-1 w-full overflow-hidden rounded-full bg-btn-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {canJump && (
          <nav
            id="exam-question-jump-nav"
            aria-label={t("questionNavLabel")}
            className={cn("gap-1.5 overflow-x-auto p-1 -mx-1 max-sm:max-h-[40dvh] max-sm:flex-wrap", jumpOpen ? "flex" : "hidden sm:flex")}
          >
            {questions.map((q, idx) => {
              const isAnswered = isQuestionAnswered ? isQuestionAnswered(q) : Boolean(q?.answer);
              return (
                <QuestionNumber
                  key={q?.id ?? idx}
                  number={idx + 1}
                  isCurrent={idx === currentIndex}
                  isAnswered={isAnswered}
                  label={`${t("question")} ${idx + 1} (${t(isAnswered ? "answered" : "unanswered")})`}
                  onSelect={() => {
                    onSelectQuestion(idx);
                    setJumpOpen(false);
                  }}
                />
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
