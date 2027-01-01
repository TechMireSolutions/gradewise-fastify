import { cn } from "@/lib/cn.js";
import { examText } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import QuestionOptionList from "@/components/assessments/QuestionOptionList.jsx";
import RubricBreakdown from "@/components/assessments/RubricBreakdown.jsx";
import { formatQuestionType, formatScore } from "@/utils/questionResult.js";
import MarkChanges from "./MarkChanges.jsx";

/**
 * One answered question of `getReviewQuestions`, for staff. `label` names the card, `heading` stands
 * above it, and `actions` are the buttons under the score.
 */
export default function AnalyticsQuestionCard({ question, lang, label = `Question ${question.number}`, heading, actions }) {
  return (
    <article
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
      className="@container bg-input border border-border rounded-lg p-5 sm:p-6 hover:border-primary/30 transition duration-200"
      aria-label={label}
    >
      {heading}
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <h4 className="font-semibold text-lg text-foreground flex items-center gap-2 flex-wrap">
          <StatusBadge variant="info">Question {question.number}</StatusBadge>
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

      <div className={cn("grid grid-cols-1 gap-4", !question.isLongText && "sm:grid-cols-3")}>
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
          <strong className="text-xs font-semibold text-muted-foreground block mb-2">
            {question.isLongText ? "Model answer" : "Correct Answer"}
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
            question.isPendingGrading || question.isLongText
              ? "bg-input border-border"
              : question.isCorrect
              ? "bg-emerald-500/10 border-emerald-500/30"
              : "bg-red-500/10 border-red-500/30"
          )}
        >
          <strong className="text-xs font-semibold text-muted-foreground block mb-2">
            Student Answer{question.lengthNote && ` (${question.lengthNote})`}
          </strong>
          <p
            className={cn(
              "text-base break-words whitespace-pre-wrap",
              question.isLongText ? "leading-relaxed" : "font-semibold",
              examText,
              question.isPendingGrading || question.isLongText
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
          {question.rightParts && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {question.rightParts.text}
            </p>
          )}
          {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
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
  );
}
