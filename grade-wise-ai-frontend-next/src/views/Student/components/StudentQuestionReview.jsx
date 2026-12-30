import { FaClipboardList } from "react-icons/fa";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import RubricBreakdown from "@/components/assessments/RubricBreakdown.jsx";
import {
  formatQuestionType,
  formatScore,
  getAnswerOutcome,
  normalizeQuestionResult,
} from "@/utils/questionResult.js";

export default function StudentQuestionReview({ results = [] }) {
  if (!Array.isArray(results) || results.length === 0) return null;

  const questions = results.map(normalizeQuestionResult);

  return (
    <DashboardSectionCard
      title="Question Review"
      subtitle="Review your answers and rubric feedback"
      icon={FaClipboardList}
      className="max-w-5xl mx-auto"
    >
      <div className="space-y-4">
        {questions.map((question, index) => {
          const outcome = getAnswerOutcome(
            question.isCorrect,
            question.score,
            question.isPendingGrading
          );
          return (
            <article
            key={question.questionId ?? index}
            style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
            className="@container rounded-2xl border border-border bg-card p-4 sm:p-5"
            aria-label={`Question ${question.questionOrder || index + 1}`}
          >
            <header className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge variant="info">
                  Question {question.questionOrder || index + 1}
                </StatusBadge>
                <span className="text-xs text-muted-foreground capitalize">
                  {formatQuestionType(question.questionType)}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-foreground tabular-nums">
                  {formatScore(question.score, question.maxScore)} pts
                </span>
                <StatusBadge variant={outcome.variant}>
                  {outcome.label}
                </StatusBadge>
              </div>
            </header>

            <p
              className="text-secondary-foreground font-medium leading-relaxed mb-3 break-words"
              dir="auto"
            >
              {question.questionText}
            </p>

            {question.options.length > 0 && (
              <ul className="mb-3 space-y-1.5 rounded-xl border border-border bg-input p-3">
                {question.options.map((option, optionIndex) => (
                  <li
                    key={`${option}-${optionIndex}`}
                    className="text-sm text-secondary-foreground flex items-start gap-2"
                  >
                    <span aria-hidden="true" className="mt-0.5 text-muted-foreground">
                      •
                    </span>
                    <span className="break-words" dir="auto">
                      {String(option)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div className="rounded-xl border border-border bg-input p-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                  Your answer
                </p>
                <p
                  className="text-sm font-semibold text-foreground break-words whitespace-pre-wrap"
                  dir="auto"
                >
                  {question.studentAnswer || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-input p-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                  Reference answer
                </p>
                <p
                  className="text-sm font-semibold text-foreground break-words whitespace-pre-wrap"
                  dir="auto"
                >
                  {question.correctAnswer || "—"}
                </p>
              </div>
            </div>

            <RubricBreakdown
              rubricPoints={question.rubricPoints}
              rubricBreakdown={question.rubricBreakdown}
            />
            </article>
          );
        })}
      </div>
    </DashboardSectionCard>
  );
}
