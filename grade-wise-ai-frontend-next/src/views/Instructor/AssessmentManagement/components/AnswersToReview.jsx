"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaCheck, FaPen } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader, focusRing, statusTone } from "@/lib/ui.js";
import { Button } from "@/components/ui";
import PassageDetails from "@/components/assessments/PassageDetails.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { formatDateTime } from "@/utils/formatDate.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getReviewQuestions } from "@/utils/questionResult.js";
import AnalyticsQuestionCard from "./AnalyticsQuestionCard.jsx";
import ChangeMarkDialog from "./ChangeMarkDialog.jsx";

/** Answers of several students, each as the question of its own exam. */
const toQuestions = (answers) =>
  answers.map((answer) => ({ ...answer, ...getReviewQuestions([answer])[0], number: answer.questionOrder + 1 }));

const getKey = ({ attemptId, questionId }) => `${attemptId}-${questionId}`;

function StudentHeading({ question }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="min-w-0 break-words text-base font-semibold text-foreground">
        <bdi>{question.studentName}</bdi>
      </p>
      <span className="text-sm text-muted-foreground">Handed in {formatDateTime(question.completedAt)}</span>
      {question.isUnsure && <StatusBadge variant="warning">The AI is unsure of this mark</StatusBadge>}
    </div>
  );
}

/** The long answers of an assessment that wait for a teacher, from `GET …/reviews`. Nothing when there are none. */
export default function AnswersToReview({ reviews, onConfirm, onChangeMark }) {
  const { total, isHolding, refusal } = reviews;
  const questions = toQuestions(reviews.answers);
  const [busyKey, setBusyKey] = useState(null);
  const [questionToMark, setQuestionToMark] = useState(null);
  const headingRef = useRef(null);
  const reviewedRef = useRef(false);

  // The card that had the focus is gone after a review, so the keyboard goes on from the heading.
  useEffect(() => {
    if (reviewedRef.current) headingRef.current?.focus();
    reviewedRef.current = false;
  }, [reviews]);

  const review = async (work) => {
    reviewedRef.current = true;
    try {
      await work();
    } catch (error) {
      reviewedRef.current = false;
      throw error;
    }
  };

  const confirm = async (question) => {
    setBusyKey(getKey(question));
    try {
      await review(() => onConfirm(question.attemptId, question.questionId));
    } catch (error) {
      toast.error(getErrorMessage(error, "The mark could not be confirmed."));
    } finally {
      setBusyKey(null);
    }
  };

  if (total === 0) return null;
  return (
    <section className={cn(card, "mb-8 overflow-hidden")} aria-labelledby="answers-to-review">
      <div className={cardHeader}>
        <h2 id="answers-to-review" ref={headingRef} tabIndex={-1} className={cn("rounded text-lg font-semibold text-foreground", focusRing)}>
          To review ({total})
        </h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground text-pretty">
          {isHolding
            ? "Students see their results once all their long answers are reviewed."
            : "The AI marked these answers twice, and the marks were far apart or one is missing. Students already see the result."}
          {total > questions.length && ` Here are the first ${questions.length}. The next ones follow as you review.`}
        </p>
      </div>
      <div className="space-y-6 p-6 sm:p-8">
        {refusal && <p className={cn("rounded-lg border px-4 py-3 text-sm text-pretty", statusTone.info)}>{refusal}</p>}
        {questions.map((question) => {
          const about = `question ${question.number} of ${question.studentName}`;
          return (
            <AnalyticsQuestionCard
              key={getKey(question)}
              question={question}
              lang={question.language}
              label={`Question ${question.number} of ${question.studentName}`}
              heading={
                <>
                  <StudentHeading question={question} />
                  <PassageDetails passage={question.passage} lang={question.language} className="mb-4" />
                </>
              }
              actions={
                refusal ? null : question.isOwn ? (
                  <p className="text-sm text-muted-foreground">This is your own exam, so someone else has to review it.</p>
                ) : (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      loading={busyKey === getKey(question)}
                      disabled={busyKey !== null}
                      aria-label={`Confirm the mark of ${about}`}
                      onClick={() => confirm(question)}
                    >
                      <FaCheck className="h-3 w-3" aria-hidden="true" />
                      <span>Confirm mark</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busyKey !== null}
                      aria-label={`Change the mark of ${about}`}
                      onClick={() => setQuestionToMark(question)}
                    >
                      <FaPen className="h-3 w-3" aria-hidden="true" />
                      <span>Change mark</span>
                    </Button>
                  </>
                )
              }
            />
          );
        })}
      </div>
      {questionToMark && (
        <ChangeMarkDialog
          question={questionToMark}
          lang={questionToMark.language}
          onSave={(questionId, mark) => review(() => onChangeMark(questionToMark.attemptId, questionId, mark))}
          onClose={() => setQuestionToMark(null)}
        />
      )}
    </section>
  );
}
