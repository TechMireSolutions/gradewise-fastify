"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, cardHeader, examText } from "@/lib/ui.js";
import { Button } from "@/components/ui";
import AttemptReportSummary from "@/components/analytics/AttemptReportSummary.jsx";
import PdfDownloadButton from "@/components/analytics/PdfDownloadButton.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import QuestionOptionList from "@/components/assessments/QuestionOptionList.jsx";
import RubricBreakdown from "@/components/assessments/RubricBreakdown.jsx";
import {
  formatQuestionType,
  formatScore,
  getReviewQuestions,
} from "@/utils/questionResult.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { detectUrdu } from "@/utils/translations.js";
import { FaArrowUp, FaPen } from "react-icons/fa";
import ChangeMarkDialog from "./ChangeMarkDialog.jsx";
import MarkChanges from "./MarkChanges.jsx";

export default function AnalyticsQuestionReview({
  answers,
  studentName,
  onScrollToAssessments,
  onChangeMark,
}) {
  const [questionToMark, setQuestionToMark] = useState(null);
  const questions = getReviewQuestions(answers.questions);
  if (questions.length === 0) return null;
  const { report } = answers;
  const lang = detectUrdu(...questions.map((question) => question.questionText));

  return (
    <div className="animate-fade-in relative">
      <div className={cn(card, "mt-10 overflow-hidden")}>
        <div className={cn(cardHeader, "flex flex-wrap items-center justify-between gap-3")}>
          <h3 className="text-lg font-semibold text-foreground break-words min-w-0">{studentName ? `Answers by ${studentName}` : "Student Answers"}</h3>
          <div className="flex flex-wrap items-center gap-2">
            {report && (
              <PdfDownloadButton size="sm" onDownload={() => downloadStudentReport({ ...answers, isTeacherCopy: true })}>
                Download PDF
              </PdfDownloadButton>
            )}
            {onScrollToAssessments && (
              <Button
                type="button"
                variant="secondary"
                onClick={onScrollToAssessments}
                size="sm"
              >
                <FaArrowUp className="w-3 h-3" aria-hidden="true" />
                <span>Back to Assessments</span>
              </Button>
            )}
          </div>
        </div>

        {report && (
          <div className="border-b border-border p-6 sm:p-8">
            <AttemptReportSummary report={report} />
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-6">
          {questions.map((question) => (
              <article
                key={question.key}
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
                className="@container bg-input border border-border rounded-lg p-5 sm:p-6 hover:border-primary/30 transition duration-200"
                aria-label={`Question ${question.number}`}
              >
                <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                  <h4 className="font-semibold text-lg text-foreground flex items-center gap-2 flex-wrap">
                    <StatusBadge variant="info">
                      Question {question.number}
                    </StatusBadge>
                    <span className="text-sm font-normal text-muted-foreground capitalize">
                      ({formatQuestionType(question.questionType)})
                    </span>
                  </h4>
                  <StatusBadge variant={question.outcome.variant}>{question.outcome.label}</StatusBadge>
                </div>

                <div className="bg-card border border-border rounded-lg p-4 mb-4">
                  <p
                    className={cn("text-secondary-foreground font-medium leading-relaxed break-words whitespace-pre-line", examText)}
                    dir="auto"
                    lang={lang}
                  >
                    <FormulaText text={question.questionText} />
                  </p>
                </div>

                {question.options.length > 0 && (
                  <div className="mb-4 bg-primary/5 border border-primary/25 rounded-lg p-4">
                    <strong className="text-xs font-semibold text-muted-foreground block mb-2">
                      Options:
                    </strong>
                    <QuestionOptionList
                      options={question.options}
                      lang={lang}
                      bulletClassName="text-primary font-semibold"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                    <strong className="text-xs font-semibold text-muted-foreground block mb-2">
                      Correct Answer
                    </strong>
                    <p
                      className={cn("font-semibold text-base text-emerald-700 dark:text-emerald-400 break-words whitespace-pre-wrap", examText)}
                      dir="auto"
                      lang={lang}
                    >
                      <FormulaText text={question.correctAnswer || "—"} />
                    </p>
                  </div>

                  <div
                    className={cn(
                      "border rounded-lg p-4",
                      question.isPendingGrading
                        ? "bg-input border-border"
                        : question.isCorrect
                        ? "bg-emerald-500/10 border-emerald-500/30"
                        : "bg-red-500/10 border-red-500/30"
                    )}
                  >
                    <strong className="text-xs font-semibold text-muted-foreground block mb-2">
                      Student Answer
                    </strong>
                    <p
                      className={cn(
                        "font-semibold text-base break-words whitespace-pre-wrap",
                        examText,
                        question.isPendingGrading
                          ? "text-foreground"
                          : question.isCorrect
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400"
                      )}
                      dir="auto"
                      lang={lang}
                    >
                      <FormulaText text={question.studentAnswer || "—"} asTyped={question.isTypedAnswer} />
                    </p>
                  </div>

                  <div className="bg-input border border-border rounded-lg p-4">
                    <strong className="text-xs font-semibold text-muted-foreground block mb-2">
                      Score Awarded
                    </strong>
                    <p className="font-semibold text-base text-foreground tabular-nums">
                      {formatScore(question.score, question.maxScore)} pts
                    </p>
                    {question.correctPairs && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {question.correctPairs.right} of {question.correctPairs.total} pairs correct
                      </p>
                    )}
                    {answers.canChangeMarks && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="mt-3"
                        aria-label={`Change the mark of question ${question.number}`}
                        onClick={() => setQuestionToMark(question)}
                      >
                        <FaPen className="h-3 w-3" aria-hidden="true" />
                        <span>Change mark</span>
                      </Button>
                    )}
                  </div>
                </div>

                <RubricBreakdown
                  rubricPoints={question.rubricPoints}
                  rubricBreakdown={question.rubricBreakdown}
                  className="mt-4"
                  lang={lang}
                />
                <MarkChanges changes={question.markChanges} number={question.number} />
              </article>
              ))}
        </div>
      </div>
      {questionToMark && (
        <ChangeMarkDialog
          question={questionToMark}
          lang={lang}
          onSave={onChangeMark}
          onClose={() => setQuestionToMark(null)}
        />
      )}
    </div>
  );
}
