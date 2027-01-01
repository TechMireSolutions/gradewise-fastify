"use client";

import { cn } from "@/lib/cn.js";
import { card, examText, panel } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { splitBlankRuns, parseBlankValues } from "@/utils/blankSegments.js";
import MultipleChoiceRenderer from "./types/MultipleChoiceRenderer.jsx";
import TrueFalseRenderer from "./types/TrueFalseRenderer.jsx";
import ShortAnswerRenderer from "./types/ShortAnswerRenderer.jsx";
import FillInBlankRenderer from "./types/FillInBlankRenderer.jsx";
import MatchingRenderer from "./types/MatchingRenderer.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import InlineBlanks from "@/components/assessments/InlineBlanks.jsx";
import QuestionMarking from "./QuestionMarking.jsx";
import { getQuestionType } from "@/utils/questionTypes.js";

export default function ExamQuestionCard({
  question,
  onAnswer,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  if (!question) return null;

  const isRTL = isRTLLanguage(language);
  const missingWordLabel = getExamTranslation(language, "missingWord");

  const rawText = question.question_text || question.questionText || "";
  const questionType = getQuestionType(question) || "multiple_choice";
  const isFillInBlank = questionType === "fill_in_the_blank";

  const { runs: blankRuns, blankCount } = isFillInBlank
    ? splitBlankRuns(rawText)
    : { runs: [], blankCount: 0 };
  const blankValues = isFillInBlank && blankCount > 0 ? parseBlankValues(question.answer, blankCount) : [];

  const handleInlineBlankChange = (blankIdx, val) => {
    if (blankCount <= 1) {
      onAnswer(question.id, val);
      return;
    }
    const next = [...blankValues];
    next[blankIdx] = val;
    onAnswer(question.id, JSON.stringify(next));
  };

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className={cn(card, "@container p-4 sm:p-8 space-y-5 sm:space-y-6")}>
      <div className={cn(panel, "text-center px-3 py-5 sm:px-5 sm:py-6")}>
        {isFillInBlank && blankCount > 0 ? (
          <div className={cn("text-lg sm:text-xl font-semibold text-foreground leading-loose text-balance", examText)}>
            <InlineBlanks
              runs={blankRuns}
              values={blankValues}
              label={missingWordLabel}
              onChange={handleInlineBlankChange}
              inputClassName="text-lg sm:text-xl"
            />
          </div>
        ) : (
          <p className={cn("text-lg sm:text-xl font-semibold text-foreground leading-relaxed text-balance whitespace-pre-line", examText)}>
            <FormulaText text={rawText || getExamTranslation(language, "questionTextMissing")} />
          </p>
        )}
      </div>

      <QuestionMarking question={{ ...question, questionType }} language={language} />

      {questionType === "multiple_choice" && (
        <MultipleChoiceRenderer question={question} onAnswer={onAnswer} />
      )}

      {questionType === "true_false" && (
        <TrueFalseRenderer question={question} onAnswer={onAnswer} />
      )}

      {questionType === "short_answer" && (
        <ShortAnswerRenderer question={question} onAnswer={onAnswer} />
      )}

      {isFillInBlank && blankCount === 0 && (
        <FillInBlankRenderer question={question} onAnswer={onAnswer} />
      )}

      {questionType === "matching" && (
        <MatchingRenderer question={question} onAnswer={onAnswer} />
      )}
    </div>
  );
}
