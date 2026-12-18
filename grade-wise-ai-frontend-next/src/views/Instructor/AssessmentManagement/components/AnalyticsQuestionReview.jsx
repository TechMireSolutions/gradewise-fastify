"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import RubricBreakdown from "@/components/assessments/RubricBreakdown.jsx";
import {
  formatScore,
  getAnswerOutcome,
  normalizeQuestionResult,
} from "@/utils/questionResult.js";
import { FaTable, FaArrowUp } from "react-icons/fa";

function displayAnswer(questionType, value) {
  if (questionType === "true_false") {
    if (value === true || String(value).toLowerCase() === "true") return "True";
    if (value === false || String(value).toLowerCase() === "false") return "False";
  }
  return value || "—";
}

export default function AnalyticsQuestionReview({
  studentQuestions = [],
  onScrollToAssessments,
}) {
  if (!Array.isArray(studentQuestions) || studentQuestions.length === 0) return null;

  const questions = studentQuestions.map(normalizeQuestionResult);

  return (
    <div className="animate-fade-in relative">
      {/* Floating Back Arrow */}
      <button
        type="button"
        onClick={onScrollToAssessments}
        className="fixed left-1/2 -translate-x-1/2 top-24 z-40 group animate-fade-in cursor-pointer"
        aria-label="Back to assessments"
      >
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-violet-600 rounded-full blur-xl opacity-40 group-hover:opacity-60 transition-opacity" />
          <div className="relative bg-gradient-to-r from-indigo-500 to-violet-600 p-4 rounded-full shadow-2xl shadow-indigo-500/30 transform transition duration-300 group-hover:scale-110 group-hover:-translate-y-1">
            <FaArrowUp className="text-white text-2xl" />
          </div>
        </div>
        <div className="absolute top-full mt-3 left-1/2 -translate-x-1/2 bg-surface-elevated border border-border text-secondary-foreground px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition duration-300 pointer-events-none transform group-hover:translate-y-1 shadow-2xl">
          Back to Assessments
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-border" />
        </div>
      </button>

      <div className={cn(card, "shadow-2xl mt-10 overflow-hidden")}>
        <div className="px-6 py-4 border-b border-border bg-input flex items-center gap-3">
          <div className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/20">
            <FaTable className="text-violet-500 dark:text-violet-400 text-sm" />
          </div>
          <h3 className="text-xl font-bold text-foreground">Student Answer Details</h3>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {questions.map((question, index) => {
            const outcome = getAnswerOutcome(question.isCorrect, question.score);

            return (
              <article
                key={question.questionId ?? index}
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
                className="@container bg-input border border-border rounded-xl p-5 sm:p-6 hover:border-indigo-500/30 transition duration-200"
                aria-label={`Question ${question.questionOrder || index + 1}`}
              >
                <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                  <h4 className="font-bold text-lg text-foreground flex items-center gap-2 flex-wrap">
                    <StatusBadge variant="info">
                      Question {question.questionOrder || index + 1}
                    </StatusBadge>
                    <span className="text-sm font-normal text-muted-foreground capitalize">
                      ({question.questionType?.replace(/_/g, " ")})
                    </span>
                  </h4>
                  <StatusBadge variant={outcome.variant}>{outcome.label}</StatusBadge>
                </div>

                <div className="bg-card border border-border rounded-xl p-4 mb-4">
                  <p
                    className="text-secondary-foreground font-medium leading-relaxed break-words"
                    dir="auto"
                  >
                    {question.questionText}
                  </p>
                </div>

                {question.options.length > 0 && (
                  <div className="mb-4 bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-4">
                    <strong className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-2">
                      Options:
                    </strong>
                    <ul className="space-y-1.5">
                      {question.options.map((option, optionIndex) => (
                        <li
                          key={`${option}-${optionIndex}`}
                          className="text-sm text-secondary-foreground flex items-start gap-2"
                        >
                          <span className="text-indigo-500 dark:text-indigo-400 font-bold mt-0.5">
                            •
                          </span>
                          <span className="break-words" dir="auto">
                            {String(option)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-emerald-500/20 to-teal-500/20 backdrop-blur-sm border border-emerald-500/30 rounded-xl p-4">
                    <strong className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-2">
                      Correct Answer
                    </strong>
                    <p
                      className="font-bold text-base text-emerald-700 dark:text-emerald-400 break-words"
                      dir="auto"
                    >
                      {displayAnswer(question.questionType, question.correctAnswer)}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "border rounded-xl p-4 backdrop-blur-sm",
                      question.isCorrect
                        ? "bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border-emerald-500/30"
                        : "bg-gradient-to-br from-red-500/20 to-rose-500/20 border-red-500/30"
                    )}
                  >
                    <strong className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-2">
                      Student Answer
                    </strong>
                    <p
                      className={cn(
                        "font-bold text-base break-words",
                        question.isCorrect
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400"
                      )}
                      dir="auto"
                    >
                      {displayAnswer(question.questionType, question.studentAnswer)}
                    </p>
                  </div>

                  <div className="bg-input border border-border rounded-xl p-4">
                    <strong className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-2">
                      Score Awarded
                    </strong>
                    <p className="font-bold text-base text-foreground tabular-nums">
                      {formatScore(question.score, question.maxScore)} pts
                    </p>
                  </div>
                </div>

                <RubricBreakdown
                  rubricPoints={question.rubricPoints}
                  rubricBreakdown={question.rubricBreakdown}
                  className="mt-4"
                />
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
