import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import { examText, examTextSmall, redPen } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import PassageDetails from "@/components/assessments/PassageDetails.jsx";
import QuestionOptionList from "@/components/assessments/QuestionOptionList.jsx";
import RubricBreakdown from "@/components/assessments/RubricBreakdown.jsx";
import {
  formatQuestionType,
  formatScore,
  getReviewQuestions,
} from "@/utils/questionResult.js";

export default function StudentQuestionReview({ results = [], passages, language }) {
  const questions = getReviewQuestions(results, passages);
  if (questions.length === 0) return null;

  return (
    <DashboardSectionCard
      title="Question Review"
      subtitle="Review your answers and rubric feedback"
      bodyClassName=""
    >
      <div className="divide-y divide-border">
        {questions.map((question) => (
          <Fragment key={question.key}>
            {question.newPassage && (
              <div className="p-4 sm:p-6">
                <PassageDetails passage={question.newPassage} lang={language} />
              </div>
            )}
            <article
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
              className="@container p-4 sm:p-6"
              aria-label={`Question ${question.number}`}
            >
              <header className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-foreground">Question {question.number}</h3>
                  <span className="text-xs text-muted-foreground capitalize">
                    {formatQuestionType(question.questionType)}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {question.rightParts && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {question.rightParts.text}
                    </span>
                  )}
                  <span className={cn(redPen, "text-lg")}>
                    {formatScore(question.score, question.maxScore)} pts
                  </span>
                  <StatusBadge variant={question.outcome.variant}>
                    {question.outcome.label}
                  </StatusBadge>
                </div>
              </header>

              <p
                className={cn("text-secondary-foreground font-medium leading-relaxed mb-3 break-words whitespace-pre-line", examText)}
                dir="auto"
                lang={language}
              >
                <FormulaText text={question.questionText} />
              </p>

              {question.options.length > 0 && (
                <QuestionOptionList
                  options={question.options}
                  lang={language}
                  className="mb-4"
                  bulletClassName="text-muted-foreground"
                />
              )}

              <div className={cn("grid grid-cols-1 gap-4 mb-3", !question.isLongText && "sm:grid-cols-2")}>
                <div className="border-s-2 border-border-strong ps-3">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Your answer{question.lengthNote && ` (${question.lengthNote})`}
                  </p>
                  <p
                    className={cn("text-sm text-foreground break-words whitespace-pre-wrap", !question.isLongText && "font-semibold", examTextSmall)}
                    dir="auto"
                    lang={language}
                  >
                    <FormulaText text={question.studentAnswer || "—"} asTyped={question.isTypedAnswer} />
                  </p>
                </div>
                <div className="border-s-2 border-border-strong ps-3">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Reference answer
                  </p>
                  <p
                    className={cn("text-sm text-foreground break-words whitespace-pre-wrap", !question.isLongText && "font-semibold", examTextSmall)}
                    dir="auto"
                    lang={language}
                  >
                    <FormulaText text={question.correctAnswer || "—"} />
                  </p>
                </div>
              </div>

              {question.teacherMark && (
                <div className="mb-3 border-s-2 border-border-strong ps-3">
                  <p className="text-sm font-semibold text-foreground">Marked by your teacher</p>
                  {question.teacherMark.reason && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-secondary-foreground" dir="auto">
                      {question.teacherMark.reason}
                    </p>
                  )}
                </div>
              )}

              <RubricBreakdown
                rubricPoints={question.rubricPoints}
                rubricBreakdown={question.rubricBreakdown}
                lang={language}
              />
            </article>
          </Fragment>
        ))}
      </div>
    </DashboardSectionCard>
  );
}
