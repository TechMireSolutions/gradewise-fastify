"use client";

import { cn } from "@/lib/cn.js";
import { card, examText } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { parseBlankValues, setBlankValue, splitBlankRuns } from "@/utils/blankSegments.js";
import MultipleChoiceRenderer from "./types/MultipleChoiceRenderer.jsx";
import TrueFalseRenderer from "./types/TrueFalseRenderer.jsx";
import ShortAnswerRenderer from "./types/ShortAnswerRenderer.jsx";
import FillInBlankRenderer from "./types/FillInBlankRenderer.jsx";
import MatchingRenderer from "./types/MatchingRenderer.jsx";
import FormulaText from "@/components/assessments/FormulaText.jsx";
import InlineBlanks from "@/components/assessments/InlineBlanks.jsx";
import WordBank from "@/components/assessments/WordBank.jsx";
import { SHARED_ANSWERS } from "@/components/assessments/answers/index.js";
import QuestionMarking from "./QuestionMarking.jsx";
import { DEFAULT_QUESTION_TYPE, findQuestionType } from "@/config/questionTypes/index.js";
import { getQuestionType } from "@/utils/questionTypes.js";

/** How each type is answered, apart from those in `SHARED_ANSWERS`. */
const EXAM_ANSWERS = {
  multiple_choice: MultipleChoiceRenderer,
  true_false: TrueFalseRenderer,
  short_answer: ShortAnswerRenderer,
  fill_in_the_blank: FillInBlankRenderer,
  matching: MatchingRenderer,
};

export default function ExamQuestionCard({
  question,
  number,
  onAnswer,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  if (!question) return null;

  const isRTL = isRTLLanguage(language);
  const missingWordLabel = getExamTranslation(language, "missingWord");

  const rawText = question.question_text || question.questionText || "";
  const questionType = getQuestionType(question) || DEFAULT_QUESTION_TYPE;
  const Answer = EXAM_ANSWERS[questionType];
  const SharedAnswer = SHARED_ANSWERS[questionType];

  const { runs: blankRuns, blankCount } = findQuestionType(questionType)?.hasBlanksInText
    ? splitBlankRuns(rawText)
    : { runs: [], blankCount: 0 };
  const blankValues = blankCount > 0 ? parseBlankValues(question.answer, blankCount) : [];

  const words = blankCount > 0 && Array.isArray(question.options) ? question.options : [];

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className={cn(card, "@container")}>
      <div className="@2xl:grid @2xl:grid-cols-[4rem_1fr]">
        {/* The margin of the answer sheet. The bar at the top says the number too. */}
        <p aria-hidden="true" className="hidden border-e border-margin/60 pe-4 pt-8 text-end text-lg leading-relaxed text-muted-foreground tabular-nums @2xl:block">
          {number}.
        </p>
        <div className="min-w-0 space-y-5 p-4 @2xl:space-y-6 @2xl:p-8">
          {blankCount > 0 ? (
            <div className={cn("text-lg font-medium text-foreground leading-loose", examText)}>
              <InlineBlanks
                runs={blankRuns}
                values={blankValues}
                words={words}
                label={missingWordLabel}
                onChange={(blankIdx, value) => onAnswer(question.id, setBlankValue(blankValues, blankIdx, value))}
                inputClassName="text-lg"
              />
              {words.length > 0 && (
                <WordBank words={words} values={blankValues} label={getExamTranslation(language, "wordBank")} />
              )}
            </div>
          ) : (
            <p className={cn("text-lg font-medium text-foreground leading-relaxed text-pretty break-words whitespace-pre-line", examText)}>
              <FormulaText text={rawText || getExamTranslation(language, "questionTextMissing")} />
            </p>
          )}

          <QuestionMarking question={{ ...question, questionType }} language={language} />

          {Answer && blankCount === 0 && <Answer question={question} onAnswer={onAnswer} />}
          {SharedAnswer && (
            <SharedAnswer
              key={question.id}
              question={question}
              value={String(question.answer ?? "")}
              onChange={(answer) => onAnswer(question.id, answer)}
              language={language}
            />
          )}
        </div>
      </div>
    </div>
  );
}
