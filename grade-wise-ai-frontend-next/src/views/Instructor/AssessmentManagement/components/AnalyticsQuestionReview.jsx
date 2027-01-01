"use client";

import { Fragment, useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import { Button } from "@/components/ui";
import AttemptReportSummary from "@/components/analytics/AttemptReportSummary.jsx";
import PassageDetails from "@/components/assessments/PassageDetails.jsx";
import PdfDownloadButton from "@/components/analytics/PdfDownloadButton.jsx";
import { getReviewQuestions } from "@/utils/questionResult.js";
import { downloadStudentReport } from "@/utils/studentReport.js";
import { detectUrdu } from "@/utils/translations.js";
import { FaArrowUp, FaPen } from "react-icons/fa";
import AnalyticsQuestionCard from "./AnalyticsQuestionCard.jsx";
import ChangeMarkDialog from "./ChangeMarkDialog.jsx";

export default function AnalyticsQuestionReview({
  answers,
  studentName,
  onScrollToAssessments,
  onChangeMark,
}) {
  const [questionToMark, setQuestionToMark] = useState(null);
  const questions = getReviewQuestions(answers.questions, answers.passages);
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
            <Fragment key={question.key}>
              <PassageDetails passage={question.newPassage} lang={lang} />
              <AnalyticsQuestionCard
                question={question}
                lang={lang}
                actions={
                  answers.canChangeMarks && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-label={`Change the mark of question ${question.number}`}
                      onClick={() => setQuestionToMark(question)}
                    >
                      <FaPen className="h-3 w-3" aria-hidden="true" />
                      <span>Change mark</span>
                    </Button>
                  )
                }
              />
            </Fragment>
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
