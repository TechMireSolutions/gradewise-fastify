import { Fragment } from "react";
import { FaClipboardList } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { examText, examTextSmall } from "@/lib/ui.js";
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
      icon={FaClipboardList}
      className="max-w-5xl mx-auto"
    >
      <div className="space-y-4">
        {questions.map((question) => (
          <Fragment key={question.key}>
            <PassageDetails passage={question.newPassage} lang={language} />
            <article
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
              className="@container rounded-xl border border-border bg-card p-4 sm:p-5"
              aria-label={`Question ${question.number}`}
            >
              <header className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge variant="info">
                    Question {question.number}
                  </StatusBadge>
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
                  <span className="text-xs font-semibold text-foreground tabular-nums">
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
                  className="mb-3 rounded-lg border border-border bg-input p-3"
                  bulletClassName="text-muted-foreground"
                />
              )}

              <div className={cn("grid grid-cols-1 gap-3 mb-3", !question.isLongText && "sm:grid-cols-2")}>
                <div className="rounded-lg border border-border bg-input p-3">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">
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
                <div className="rounded-lg border border-border bg-input p-3">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">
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
                <div className="mb-3 rounded-lg border border-border bg-input p-3">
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
